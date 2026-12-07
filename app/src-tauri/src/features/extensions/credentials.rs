//! Host-only persistence for extension Engine credentials in the OS credential store.
use keyring::v1::{Entry, Error};
use serde::{Deserialize, Serialize};
use tauri::Webview;
use sha2::{Digest, Sha256};
use crate::core::state::EngineState;

const SERVICE: &str = "cluaiz.app.extension-engine";

#[tauri::command]
pub fn extension_engine_connection_id(webview: Webview, state: tauri::State<'_, EngineState>) -> Result<String, String> {
    if webview.label() != super::HOST_VIEW { return Err("Only the App host can inspect the Engine connection.".into()); }
    let saved = state.native_config.lock().map_err(|_| "Engine connection state is unavailable.")?;
    let config = saved.as_ref().ok_or("Native Engine is not connected.")?;
    let home = config.home.canonicalize().map_err(|_| "Engine home is unavailable.")?;
    Ok(format!("{:x}", Sha256::digest(home.to_string_lossy().as_bytes())))
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct EngineCredential {
    pub key_name: String,
    pub token: String,
    pub policy_hash: String,
}

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct StoredCredential {
    connection: String,
    credential: EngineCredential,
}

fn read_bound(credential: &Entry, connection: &str) -> Result<Option<EngineCredential>, String> {
    match credential.get_password() {
        Ok(text) => {
            let saved: StoredCredential = serde_json::from_str(&text)
                .map_err(|_| "Stored extension credential is invalid.")?;
            if saved.connection != connection {
                return Err("Reconnect the original Engine and revoke this extension's access first.".into());
            }
            validate(&saved.credential)?;
            Ok(Some(saved.credential))
        }
        Err(Error::NoEntry) => Ok(None),
        Err(_) => Err("Could not read the OS credential store.".into()),
    }
}

fn entry(caller: &str, id: &str, connection: &str) -> Result<Entry, String> {
    if caller != super::HOST_VIEW {
        return Err("Only the App host can access extension credentials.".into());
    }
    if !super::packages::valid_id(id) || connection.len() != 64 || !connection.bytes().all(|b| b.is_ascii_hexdigit()) {
        return Err("Invalid extension credential identity.".into());
    }
    // One slot per installed extension prevents orphaning keys by switching Engines.
    Entry::new(SERVICE, id)
        .map_err(|_| "OS credential store is unavailable.".into())
}

fn validate(value: &EngineCredential) -> Result<(), String> {
    if value.key_name.is_empty() || value.key_name.len() > 40
        || !value.key_name.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
        || value.token.is_empty() || value.token.len() > 4096 || value.token.contains(['\r', '\n'])
        || value.policy_hash.len() != 64 || !value.policy_hash.bytes().all(|b| b.is_ascii_hexdigit()) {
        return Err("Invalid extension Engine credential.".into());
    }
    Ok(())
}

#[tauri::command]
pub async fn extension_engine_credential_read(webview: Webview, id: String, connection: String) -> Result<Option<EngineCredential>, String> {
    let credential = entry(webview.label(), &id, &connection)?;
    tauri::async_runtime::spawn_blocking(move || {
        read_bound(&credential, &connection)
    }).await.map_err(|_| "Credential storage task failed.".to_string())?
}

#[tauri::command]
pub async fn extension_engine_credential_save(webview: Webview, id: String, connection: String, value: EngineCredential) -> Result<(), String> {
    let credential = entry(webview.label(), &id, &connection)?;
    validate(&value)?;
    tauri::async_runtime::spawn_blocking(move || {
        if read_bound(&credential, &connection)?.is_some() {
            return Err("Revoke the existing extension credential before saving another.".into());
        }
        let text = serde_json::to_string(&StoredCredential { connection, credential: value })
            .map_err(|_| "Could not encode extension credential.")?;
        credential.set_password(&text)
            .map_err(|_| "Could not save the extension credential in the OS store.".into())
    })
        .await.map_err(|_| "Credential storage task failed.".to_string())?
}

#[tauri::command]
pub async fn extension_engine_credential_remove(webview: Webview, id: String, connection: String) -> Result<(), String> {
    let credential = entry(webview.label(), &id, &connection)?;
    tauri::async_runtime::spawn_blocking(move || {
        read_bound(&credential, &connection)?;
        match credential.delete_credential() {
            Ok(()) | Err(Error::NoEntry) => Ok(()),
            Err(_) => Err("Could not remove the OS extension credential.".into()),
        }
    }).await.map_err(|_| "Credential storage task failed.".to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn guest_and_invalid_identity_fail_before_opening_the_store() {
        assert!(entry("guest", "example.notes", &"a".repeat(64)).is_err());
        assert!(entry(super::super::HOST_VIEW, "../escape", &"a".repeat(64)).is_err());
        assert!(entry(super::super::HOST_VIEW, "example.notes", "bad").is_err());
    }

    #[test]
    #[ignore = "writes and removes a unique fixture in the OS credential store"]
    fn os_store_roundtrip_and_connection_binding() {
        let id = format!("fixture.{}", uuid::Uuid::new_v4().simple());
        let connection = "a".repeat(64);
        let slot = entry(super::super::HOST_VIEW, &id, &connection).expect("fixture entry");
        let saved = StoredCredential { connection: connection.clone(), credential: EngineCredential {
            key_name: "fixture".into(), token: "test-only-not-an-engine-key".into(), policy_hash: "b".repeat(64),
        }};
        let text = serde_json::to_string(&saved).expect("fixture encoding");
        slot.set_password(&text).expect("fixture write");
        let result = read_bound(&slot, &connection);
        let wrong = read_bound(&slot, &"c".repeat(64));
        slot.delete_credential().expect("fixture cleanup");
        assert_eq!(result.expect("fixture read").expect("saved value").key_name, "fixture");
        assert!(wrong.is_err());
        assert!(read_bound(&slot, &connection).expect("empty slot").is_none());
    }
}
