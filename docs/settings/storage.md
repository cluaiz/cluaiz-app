<!-- name: Storage settings in the Cluaiz App
description: See what uses disk space in the Cluaiz App, delete what you do not need, connect S3 storage for files, and keep chats in your own database with a backup copy. -->

# Storage settings

**Settings > Storage** shows what Cluaiz keeps on your disk, and lets you connect your own file storage and your own
database.

## Local storage

![Used space by kind: models, chats, tools and skills, artifacts and projects, with a bar for the whole disk](../assets/settings/storage.webp "Settings > Storage > Local storage")

- The bar shows the disk: what Cluaiz uses, other files, and free space.
- **What takes the space** has one row for each kind. Click a row to see its items and delete single ones.
- **When something is deleted** decides between the bin of your system (the default) and deleting for good.

The App asks before each delete. The files of a folder that you added as a project are never counted or deleted here.

## External storage

Connect a storage that speaks S3, from a cloud provider or on your own server. You need its address, the name of the bucket
and a key. The key is saved in the Engine.

## Database

![Where chats are saved: this computer as the main store, the button Connect database, and the state of the sync](../assets/settings/storage-database.webp "Settings > Storage > Database")

Chats are saved on this computer. You can connect Postgres, MySQL, SQLite or MongoDB, and choose what each one is for:

| Use | What happens |
| --- | --- |
| Main store | Chats are read from it and written to it |
| Backup copy | Each chat is also written to it. **Sync now** sends what is still waiting |

1. Press **Connect database** and choose the kind.
2. Fill in the address and the sign-in, and press **Test and save**.
3. Choose **Use as backup copy** or **Make main**.

**Copy chats** copies the chats that you already have from one store to another. **Engine backup** saves the chats, people
and settings of this Engine in one file. Chats marked local-only stay on this computer in every case.

## How not to use it

- Do not delete a model that is in use. Unload it first.
- Changing the main store does not move the chats you already have. Copy them first.
- A backup copy is not an archive: check that **Up to date** is shown before you rely on it.
