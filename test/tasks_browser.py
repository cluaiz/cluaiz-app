"""The Tasks page in the real App, against a made-up Engine that follows the contract of `todos.*` and `planned.between`.

python test/tasks_browser.py [folder for pictures] [part of a case name]
PAGE is the address of the App (default http://localhost:1420), CHANNEL the browser (default msedge). The script answers for the
Engine itself; every other address, port 8000 included, is blocked. The clock of the page stands at 14:30 on Monday 28 December 2026.
"""
import json
import os
import re
import sys
import time
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

PAGE = os.environ.get("PAGE", "http://localhost:1420")
ENGINE = "http://127.0.0.1:8027"
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else None
ONLY = sys.argv[2] if len(sys.argv) > 2 else ""
NOW = datetime(2026, 12, 28, 14, 30).astimezone()
TODAY = NOW.date()
day = lambda offset=0: (TODAY + timedelta(days=offset)).isoformat()
at = lambda offset, clock="00:00": datetime.fromisoformat(f"{day(offset)}T{clock}").astimezone().isoformat()
PROJECT = {"id": "p_shop", "name": "Shop", "kind": "dedicated", "folder": "C:/work/shop", "work_dir": "C:/work/shop", "created": at(-9), "updated": at(-9), "revision": 1}
CODES = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"]


class Engine:
    """`gone`: names an older Engine does not have (a name with a dot at its end is a whole group)"""

    def __init__(self, todos=(), flows=(), runs=(), asks=(), jobs=(), gone=(), missed=(), chat=()):
        self.chat = list(chat)  # The messages of one saved chat
        self.todos, self.days, self.trash = {}, {}, {}
        self.flows, self.runs, self.asks, self.jobs, self.gone, self.missed = list(flows), list(runs), list(asks), list(jobs), gone, list(missed)
        self.sent, self.events, self.waiting, self.settings = [], [], [], {"remind": [0], "day_time": "09:00", "trash_days": 30}
        self.context, self.held_since = None, {}  # When each waiting question came
        for one in todos:
            self.add(one)

    def add(self, fields):
        made = {"id": f"td_{len(self.todos) + len(self.trash) + 1}", "note": "", "date": None, "time": None, "timezone": "Asia/Kolkata", "repeat": None, "remind": None, "project_id": None, "session_id": None, "message_id": None,
                "by": "user", "automation": None, "done_at": None, "created": at(-3), "updated": at(-3), "version": 1, **{k: v for k, v in fields.items() if k != "ticked"}}
        self.todos[made["id"]] = made
        for ticked in fields.get("ticked", ()):
            self.days[(made["id"], ticked)] = {"date": ticked, "time": made["time"], "done": True}
        return made

    # -- time, which is the Engine's work

    def falls(self, todo, first, last):
        """(day of the rule, day it stands on, time, done) of every time between two days"""
        start = todo["date"] and date.fromisoformat(todo["date"])
        rule = dict(part.split("=") for part in (todo["repeat"] or "").split(";") if part)
        found = []
        if start and not rule:
            found = [(start.isoformat(), start.isoformat(), todo["time"], bool(todo["done_at"]))]
        elif start:
            on = start
            while on <= last + timedelta(days=3):
                gap, step = (on - start).days, int(rule.get("INTERVAL", 1))
                fits = gap % step == 0 if rule["FREQ"] == "DAILY" else (gap // 7 % step == 0 and CODES[on.weekday()] in rule.get("BYDAY", CODES[start.weekday()]).split(",")) if rule["FREQ"] == "WEEKLY" else on.day == start.day
                if fits:
                    kept = self.days.get((todo["id"], on.isoformat()), {"date": on.isoformat(), "time": todo["time"], "done": False})
                    found.append((on.isoformat(), kept["date"], kept["time"], kept["done"]))
                on += timedelta(days=1)
        return sorted((one for one in found if first.isoformat() <= one[1] <= last.isoformat()), key=lambda one: (one[1], one[2] or ""))

    over = staticmethod(lambda one: one[1] < day() or (one[1] == day() and one[2] is not None and one[2] < "14:30"))
    show = staticmethod(lambda one: {"day": one[0], "date": one[1], "time": one[2], "at": datetime.fromisoformat(f"{one[1]}T{one[2] or '00:00'}").astimezone().isoformat(), "all_day": one[2] is None, "snoozed_until": None})

    def todo(self, todo):
        times = self.falls(todo, TODAY - timedelta(days=60), TODAY + timedelta(days=400)) if not todo["done_at"] else []
        past, ahead = [one for one in times if self.over(one)], [one for one in times if not self.over(one) and not one[3]]
        late = past[-1] if past and not past[-1][3] else None
        return {**todo, "status": "done" if todo["done_at"] else "overdue" if late else "open", "next": ahead and self.show(ahead[0]) or None, "overdue": late and self.show(late), "repeat_text_parts": None}

    def planned(self, first, last, project):
        rows = [{"kind": "todo", "id": todo["id"], "title": todo["title"], "project_id": todo["project_id"], "status": "done" if one[3] else "overdue" if self.over(one) else "open", "version": todo["version"], **self.show(one)}
                for todo in self.todos.values() if not project or todo["project_id"] == project for one in self.falls(todo, first, last)]
        for flow in self.flows:
            for offset in range((first - TODAY).days, (last - TODAY).days + 1):
                clock = flow["clock"]
                when = datetime.fromisoformat(f"{day(offset)}T{clock}").astimezone()
                if (project or flow["home"]) == flow["home"] and offset >= -7:
                    rows.append({"kind": "automation", "name": flow["name"], "title": flow["name"], "at": when.isoformat(), "day": day(offset), "date": day(offset), "time": clock, "all_day": False, "project_id": flow["home"],
                                 "status": "missed" if offset == flow.get("missed") else "succeeded" if when < NOW else "planned"})
        return {"planned": sorted(rows, key=lambda row: row["at"])[:5000], "cut": len(rows) > 5000}

    # -- the wire

    def call(self, method, p):
        self.sent.append((method, p))
        fail = lambda code, text, data=None: {"error": {"code": code, "message": text, **({"data": data} if data else {})}}
        if any(method == name or (name.endswith(".") and method.startswith(name)) for name in self.gone):
            return fail(-32601, f"No method {method}")
        if method.startswith("todos.") and p.get("id"):
            if method == "todos.get":
                return {"result": self.todo(self.todos[p["id"]])} if p["id"] in self.todos else fail(-32004, "No such task")
            known = self.todos.get(p["id"]) or self.trash.get(p["id"])
            if not known:
                return fail(-32004, "No such task")
            if "version" in p and p["version"] != known["version"]:
                return fail(-32009, "The task has another version now", {"kind": "stale_version", "version": known["version"]})
            known["version"] += 1
            done = p.get("done", True)
            if method == "todos.update":
                known.update({k: v for k, v in p.items() if k not in ("id", "version")})
            elif method == "todos.complete" and known["repeat"]:
                assert self.falls(known, date.fromisoformat(p["day"]) - timedelta(days=9), date.fromisoformat(p["day"]) + timedelta(days=9)), p
                kept = self.days.setdefault((known["id"], p["day"]), {"date": p["day"], "time": known["time"], "done": False})
                kept["done"] = done
            elif method == "todos.complete":
                known["done_at"] = NOW.isoformat() if done else None
            elif method == "todos.move":
                self.days[(known["id"], p["day"])] = {"date": p["date"], "time": p["time"], "done": False}
            elif method == "todos.delete":
                self.trash[known["id"]] = self.todos.pop(known["id"])
            elif method == "todos.restore":
                self.todos[known["id"]] = self.trash.pop(known["id"])
            return {"result": self.todo(known)}
        if method == "todos.create":
            assert "id" not in p and p["title"], p
            return {"result": self.todo(self.add(p))}
        if method == "todos.list":
            rows = [self.todo(todo) for todo in self.todos.values() if p.get("status") != "done" and not todo["done_at"] or p.get("status") == "done" and todo["done_at"]]
            rows = [row for row in rows if not p.get("project_id") or row["project_id"] == p["project_id"]]
            begin, most = int(p.get("after") or 0), p.get("limit", 100)
            return {"result": {"todos": rows[begin:begin + most], "total": len(rows), "next": str(begin + most) if len(rows) > begin + most else None}}
        if method in ("approvals.approve", "approvals.reject"):
            ask = next(one for one in self.asks if one["id"] == p["approval_id"])
            self.asks.remove(ask)
            return {"result": {"approval": {**ask, "status": "approved" if method.endswith("approve") else "rejected"}}}
        if method == "config.set" and p["section"] == "todos":
            self.settings.update(p["patch"])
        if method in ("config.get", "config.set"):
            if p.get("section") == "todos" and "todos." in self.gone:
                return fail(-32602, "unknown variant `todos`")
            return {"result": {p.get("section", "engine"): self.settings if p.get("section") == "todos" else {}}}
        if method == "work.list" and "session_id" not in p and "work.all" in self.gone:
            return fail(-32602, "missing field `session_id`")
        name = lambda flow: {"name": flow["name"], "project": "C:/work/shop" if flow["home"] else "C:/work", "path": f"C:/work/{flow['name']}.yaml", "format": "yaml", "enabled": True, "triggers": [{"id": "t", "kind": "schedule", "status": "active", "next_at": at(0 if flow["clock"] > "14:30" else 1, flow["clock"])}]}
        return {"result": {
            "users.me": lambda: {"user": {"id": "u_owner", "name": "Owner"}, "working_org": "org_me", "orgs": [{"id": "org_me", "name": "Owner (personal)", "role": "owner", "personal": True}]},
            "rpc.discover": lambda: {"methods": [{"name": f"{p.get('group')}.list"}] if p.get("group") in ("todos", "work") and f"{p.get('group')}." not in self.gone else []},
            "planned.between": lambda: self.planned(date.fromisoformat(p["from"]), date.fromisoformat(p["to"]), p.get("project_id")),
            "todos.missed": lambda: {"missed": self.missed}, "projects.list": lambda: {"projects": [PROJECT], "root": "C:/work"}, "projects.groups": lambda: {"groups": []}, "projects.open": lambda: PROJECT, "projects.get": lambda: PROJECT,
            "workspace.get": lambda: {"path": "C:/work", "default": "C:/work"},
            "automations.list": lambda: {"automations": [name(flow) for flow in self.flows if flow["home"] == p.get("project")]},
            "automations.get": lambda: {**next(name(flow) for flow in self.flows if flow["name"] == p["name"]), "format": "yaml", "text": f"name: {p['name']}\n"},
            "automations.runs": lambda: {"runs": [run for run in self.runs if (not p.get("status") or run["status"] in p["status"])], "next": None},
            "approvals.list": lambda: {"pending": self.asks}, "work.list": lambda: {"jobs": self.jobs},
            "fs.list": lambda: {"items": [{"name": "notes.md", "path": "notes.md", "is_folder": False, "size": 12, "modified": at(-1)}] if str(p.get("path")).endswith("shop") else [], "truncated": False, "skipped": 0},
            "sessions.list": lambda: {"sessions": [self.header()] if self.chat else [], "total": len(self.chat[:1]), "next": None},
            "sessions.header": self.header, "sessions.messages": lambda: {"messages": self.chat, "total": len(self.chat)},
        }.get(method, lambda: {})()}

    def header(self):
        return {"id": "s_1", "title": "Plans for the week", "created": at(0, "14:00"), "updated": at(0, "14:20"), "message_count": len(self.chat), "last_seq": len(self.chat)}

    def tell(self, name, **data):
        self.events.append({"seq": len(self.events) + 1, "name": name, "at": NOW.isoformat(), "data": data})
        held, self.waiting = self.waiting, []
        for route, body, headers in held:
            try:
                route.fulfill(json={"jsonrpc": "2.0", "id": body["id"], "result": self.page_of(body["params"])}, headers=headers)
            except Exception:
                pass  # The page that asked is gone

    def page_of(self, p):
        found = [event for event in self.events if event["seq"] > p.get("after", 0)][:p.get("limit", 100)]
        return {"events": found, "next": found[-1]["seq"] if found else p.get("after", 0), "latest_seq": len(self.events)}

    def answer(self, route):
        request = route.request
        if not request.url.startswith(ENGINE):
            return route.abort()
        headers = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*"}
        if request.method == "OPTIONS":
            return route.fulfill(status=204, headers=headers)
        if not request.url.endswith("/v1/cep"):
            return route.fulfill(json={"status": "ok"}, headers=headers)
        body = request.post_data_json
        p = body.get("params") or {}
        if body["method"] == "system.events":
            if p.get("wait_ms") and not self.page_of(p)["events"]:
                self.waiting.append((route, body, headers))  # Answered when something happens
                self.held_since[id(route)] = time.monotonic()
                return None
            return route.fulfill(json={"jsonrpc": "2.0", "id": body["id"], "result": self.page_of(p)}, headers=headers)
        return route.fulfill(json={"jsonrpc": "2.0", "id": body["id"], **self.call(body["method"], p)}, headers=headers)


class Check:
    def __init__(self, page, engine):
        self.page, self.engine = page, engine

    def open(self, view="today", **more):
        query = "&".join([f"workView=tasks:{view}" if not more else "", *(f"{k}={v}" for k, v in more.items())]).strip("&")
        self.page.goto(f"{PAGE}/work?{query}", wait_until="commit")
        if self.page.viewport_size["width"] < 640:  # A phone starts with the list; a tap opens the page
            self.page.get_by_role("button", name=re.compile("^Tasks")).click(timeout=60000)
            self.tab(view.capitalize())
        expect(self.page.get_by_role("heading", level=1, name="Tasks")).to_be_visible(timeout=60000)
        expect(self.page.get_by_role("status", name="Reading the tasks")).to_have_count(0, timeout=20000)
        expect(self.page.get_by_role("status", name="Cluaiz is starting")).to_have_count(0, timeout=60000)

    def tab(self, name):
        self.page.get_by_role("tab", name=name, exact=True).click()

    def button(self, name, exact=True):
        return self.page.get_by_role("button", name=name, exact=exact)

    def row(self, title):
        return self.page.locator("li[data-task]").filter(has=self.page.get_by_text(title, exact=True))

    def group(self, name):
        return self.page.get_by_role("region", name=name, exact=True)

    def sees(self, text):
        expect(self.page.get_by_text(text).first).to_be_visible()

    def calls(self, method):
        return [p for name, p in self.engine.sent if name == method]

    def shot(self, name, whole=False):
        self.page.wait_for_timeout(350)
        wide = self.page.evaluate("[...document.querySelectorAll('.overflow-y-auto')].filter(e => e.clientWidth && e.scrollWidth > e.clientWidth + 1 && !e.matches('textarea')).map(e => e.className)")
        assert not wide, f"{name}: something scrolls sideways: {wide}"
        if OUT:
            OUT.mkdir(parents=True, exist_ok=True)
            self.page.screenshot(path=OUT / f"{name}.png")


FLOWS = [{"name": "Daily report", "clock": "18:00", "home": None}, {"name": "Stock check", "clock": "07:00", "home": "p_shop", "missed": 0}]
RUN = lambda id_, name, status, **more: {"run_id": id_, "automation": name, "project": "C:/work/shop" if name == "Stock check" else "C:/work", "status": status, "created_at": at(0, "09:00"), "started_at": at(0, "09:00"), **more}
RUNS = [RUN("r1", "Price watch", "running", steps_done=2, task_id="t_9"), RUN("r2", "Daily report", "failed", finished_at=at(0, "10:05"), error={"message": "The mail server refused the password."}),
        RUN("r3", "Stock check", "succeeded", finished_at=at(0, "11:00")), RUN("r4", "Stock check", "succeeded", finished_at=at(0, "12:00"))]
ASKS = [{"id": "ap_1", "method": "automations.run", "target": "Newsletter (r9): Send the newsletter to 212 people? — The draft is ready.", "principal": "automation:Newsletter", "created_at": at(0, "14:10"), "expires_at": at(1, "14:10"), "status": "pending", "automation": "Newsletter", "project_id": None}]
TODOS = [{"title": "Send the client the update", "date": day(1), "time": "11:00"}, {"title": "Drink water", "date": day(-20), "time": "16:00", "repeat": "FREQ=DAILY", "ticked": [day(-n) for n in range(1, 21)], "by": "chat", "session_id": "s_1"},
         {"title": "Pay the electricity bill", "date": day(-2)}, {"title": "Order paper", "date": day(), "time": "17:15", "project_id": "p_shop"}, {"title": "Read the book about gardens"}]
FULL = lambda **more: Engine(TODOS, FLOWS, RUNS, ASKS, **more)


def today(c):
    c.open()
    expect(c.group("Waiting for you")).to_contain_text("Send the newsletter to 212 people?")
    expect(c.group("Overdue")).to_contain_text("Pay the electricity bill")
    expect(c.group("Overdue")).to_contain_text("Stock check")
    expect(c.group("Running now")).to_contain_text("Price watch")
    for title in ("Drink water", "Order paper", "Daily report"):
        expect(c.group("Today")).to_contain_text(title)
    expect(c.group("Finished today")).to_contain_text("The mail server refused the password.")
    expect(c.group("Finished today")).to_contain_text("2 times today")
    # The same number in the sidebar: one waits, two are overdue
    expect(c.page.get_by_role("navigation", name="Projects").get_by_role("button", name=re.compile("^Tasks"))).to_contain_text("3")
    c.shot("today")
    # Only today of a daily task is ticked off, and it can be taken back
    c.page.locator("label").filter(has=c.page.get_by_role("checkbox", name="Done: Drink water")).click()
    expect(c.group("Finished today")).to_contain_text("Drink water")
    assert c.calls("todos.complete")[-1]["day"] == day(), c.calls("todos.complete")
    c.button("Undo").click()
    expect(c.group("Today")).to_contain_text("Drink water")
    c.row("Pay the electricity bill").get_by_role("button", name="Move to today").click()
    expect(c.group("Today")).to_contain_text("Pay the electricity bill")
    c.row("Send the newsletter to 212 people?").get_by_role("button", name="Approve").click()
    expect(c.group("Waiting for you")).to_have_count(0)
    assert c.calls("approvals.approve") == [{"approval_id": "ap_1"}]


def own(c):
    """Writing down, changing, putting off and deleting, all in its place"""
    c.open("list")
    c.button("New task").first.click()
    form = c.page.get_by_role("form", name="New task")
    form.get_by_label("Title").fill("Call the dentist")
    form.get_by_role("button", name=re.compile("^Day:")).click()
    c.page.get_by_text("Tomorrow", exact=True).last.click()
    form.get_by_label("Time; empty: the whole day").fill("09:30")
    form.get_by_role("button", name=re.compile("^Repeat:")).click()
    c.page.get_by_text("Every weekday", exact=True).click()
    form.get_by_role("button", name=re.compile("^Reminder:")).click()
    c.page.get_by_text("5 minutes before", exact=True).click()
    c.page.keyboard.press("Escape")
    c.shot("form")
    form.get_by_role("button", name="Add task").click()
    expect(form).to_have_count(0)
    made = c.calls("todos.create")[-1]
    assert (made["title"], made["date"], made["time"], made["repeat"], made["remind"]) == ("Call the dentist", day(1), "09:30", "FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR", [5]), made
    expect(c.row("Call the dentist")).to_contain_text("Every weekday")
    # A repeating task that gets another time: this day only, or every time
    c.row("Call the dentist").get_by_text("Call the dentist").click()
    form = c.page.get_by_role("form", name="Change Call the dentist")
    form.get_by_label("Time; empty: the whole day").fill("10:00")
    c.shot("change")
    form.get_by_role("button", name="Only this day").click()
    expect(form).to_have_count(0)
    assert c.calls("todos.move")[-1] == {"id": "td_1", "day": day(1), "date": day(1), "time": "10:00"}, c.calls("todos.move")
    expect(c.row("Call the dentist")).to_contain_text(re.compile("10:00"))
    c.button("Undo").click()
    expect(c.row("Call the dentist")).to_contain_text(re.compile("9:30"))
    # Changed somewhere else meanwhile: said, and nothing is overwritten
    c.row("Call the dentist").get_by_text("Call the dentist").click()
    c.engine.todos["td_1"].update(version=40, title="Call Dr. Rao")
    form.get_by_label("Title").fill("Something else")
    form.get_by_role("button", name="Save").click()
    c.sees("changed somewhere else")
    assert c.engine.todos["td_1"]["title"] == "Call Dr. Rao"
    c.page.keyboard.press("Escape")
    c.open("list")
    c.row("Call Dr. Rao").get_by_text("Call Dr. Rao").click()
    c.button("Delete every time").click()
    expect(c.row("Call Dr. Rao")).to_have_count(0)
    c.button("Undo").click()
    expect(c.row("Call Dr. Rao")).to_be_visible()


def rhythm(c):
    """An own rhythm: every 2 weeks on two days until a day"""
    c.open("list")
    c.button("New task").first.click()
    form = c.page.get_by_role("form", name="New task")
    form.get_by_label("Title").fill("Water the plants")
    form.get_by_role("button", name=re.compile("^Day:")).click()
    c.page.get_by_text("Today", exact=True).last.click()
    form.get_by_role("button", name=re.compile("^Repeat:")).click()
    c.page.get_by_text("Own rhythm", exact=True).click()
    form.get_by_label("How many").fill("2")
    form.get_by_role("button", name="Days, weeks, months or years").click()
    c.page.get_by_text("weeks", exact=True).last.click()
    form.get_by_role("button", name="Thursday").click()
    form.get_by_role("button", name=re.compile("^Last day:")).click()
    c.page.get_by_text(re.compile("^In a week")).click()
    c.shot("rhythm")
    form.get_by_role("button", name="Add task").click()
    expect(form).to_have_count(0)
    assert c.calls("todos.create")[-1]["repeat"].startswith("FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TH;UNTIL="), c.calls("todos.create")[-1]


def calendar(c):
    c.open("calendar")
    cell = lambda offset: c.page.locator(f"[data-drop-day='{day(offset)}']").first
    expect(cell(0)).to_contain_text("Drink water")
    expect(cell(1)).to_contain_text("Send the client the update")
    c.shot("month")
    # A click on a day opens a new task on that day
    c.page.locator(f"[data-day-button='{day(3)}']").click()
    form = c.page.get_by_role("form", name="New task")
    expect(form.get_by_role("button", name=re.compile("^Day:"))).to_contain_text("Thursday")
    form.get_by_label("Title").fill("New year shopping")
    c.shot("month-new")
    form.get_by_role("button", name="Add task").click()
    expect(cell(3)).to_contain_text("New year shopping")
    assert c.calls("todos.create")[-1]["date"] == day(3)
    # Dragging moves it, with its time
    event = cell(1).locator("[data-event]").filter(has_text="Send the client")
    a, b = event.bounding_box(), cell(2).bounding_box()
    c.page.mouse.move(a["x"] + 20, a["y"] + 8)
    c.page.mouse.down()
    c.page.mouse.move(b["x"] + 40, b["y"] + 60, steps=8)
    c.page.mouse.up()
    expect(cell(2)).to_contain_text("Send the client")
    moved = c.calls("todos.update")[-1]
    assert (moved["date"], moved["time"]) == (day(2), "11:00"), moved
    c.page.get_by_role("tab", name="Week", exact=True).click()
    c.page.wait_for_timeout(500)
    c.shot("week")
    # A click on an hour sets the time too
    hours = c.page.locator(f"[data-drop-day='{day(3)}'][data-drop-hours]")
    box, view = hours.bounding_box(), hours.evaluate("e => e.closest('.overflow-y-auto').getBoundingClientRect().top")
    clock = 15 * 60
    c.page.mouse.click(box["x"] + 30, box["y"] + box["height"] * (clock + 5) / 1440)
    assert box["y"] + box["height"] * clock / 1440 > view
    form = c.page.get_by_role("form", name="New task")
    expect(form.get_by_label("Time; empty: the whole day")).to_have_value("15:00")
    c.shot("week-new")
    c.page.keyboard.press("Escape")
    # With the keyboard: Alt and an arrow key
    c.page.locator("[data-drop-hours] [data-event]").filter(has_text="Send the client").focus()
    c.page.keyboard.press("Alt+ArrowDown")
    c.page.wait_for_timeout(400)
    assert c.calls("todos.update")[-1]["time"] == "11:15", c.calls("todos.update")[-1]
    c.page.get_by_role("tab", name="Day", exact=True).click()
    c.shot("day")
    c.button("Next day").click()
    expect(c.page.get_by_role("heading", level=2, name=re.compile("29"))).to_be_visible()


def empty(c):
    c.open()
    c.sees("Nothing to do today")
    c.shot("empty-today")
    c.tab("List")
    c.sees("Nothing is planned")
    c.button("Finished").click()
    c.sees("Nothing is finished yet")
    c.tab("Calendar")
    expect(c.page.locator("[data-event]")).to_have_count(0)
    c.shot("empty-calendar")


def old(c):
    """An Engine without own tasks: everything else is there, and it says what is missing"""
    c.open()
    c.sees("Your own tasks and reminders need a newer Engine.")
    expect(c.button("New task")).to_have_count(0)
    expect(c.group("Waiting for you")).to_contain_text("Send the newsletter")
    expect(c.group("Running now")).to_contain_text("Price watch")
    expect(c.group("Today")).to_contain_text("Daily report")
    expect(c.page.get_by_role("alert")).to_have_count(0)
    c.shot("old-today")
    c.tab("Calendar")
    expect(c.page.locator(f"[data-drop-day='{day()}']").first).to_contain_text("Stock check")
    c.sees("names only the next time of each automation")
    c.shot("old-calendar")
    assert not [name for name, _ in c.engine.sent if name.startswith(("todos.", "planned."))]


def finished(c):
    c.open("list")
    c.button("Finished").click()
    c.sees("Paid the rent")
    expect(c.row("Daily report")).to_contain_text("Failed")
    c.shot("finished")
    c.row("Daily report").get_by_role("button", name="Run again").click()
    assert c.calls("automations.run")[-1]["name"] == "Daily report"


def project(c):
    c.open(workView="all", workProject="p_shop", workArea="tasks")
    expect(c.row("Order paper")).to_be_visible()
    expect(c.row("Drink water")).to_have_count(0)
    c.shot("project")
    c.button("New task").first.click()
    c.page.get_by_label("Title").fill("Count the boxes")
    c.page.keyboard.press("Enter")
    expect(c.row("Count the boxes")).to_be_visible()
    assert c.calls("todos.create")[-1]["project_id"] == "p_shop"
    c.tab("Calendar")
    assert "workArea=tasks" in c.page.url and "workFolder=calendar" in c.page.url, c.page.url


def cover(c):
    """The buttons on the cover of a project, for the owner of the Engine and with something to study: all in sight"""
    phone = c.page.viewport_size["width"] < 640
    c.page.goto(f"{PAGE}/work?workView=all" + ("" if phone else "&workProject=p_shop"), wait_until="commit")
    if phone:  # A phone starts with the list; a tap opens the page
        c.page.get_by_role("button", name=re.compile("^All projects")).click(timeout=60000)
        c.page.get_by_text("Shop", exact=True).first.click()
    names = ["Study", "Chats", "Tasks", "Agent", "Storage"]
    buttons = [c.page.locator("[data-work-cover]").get_by_role("button", name=name, exact=True) for name in names]
    expect(buttons[0]).to_be_visible(timeout=60000)
    expect(buttons[-1]).to_be_visible()
    c.page.wait_for_timeout(400)
    if OUT:
        OUT.mkdir(parents=True, exist_ok=True)
        c.page.screenshot(path=OUT / f"cover-{c.page.viewport_size['width']}.png")
    frame, boxes = c.page.locator("[data-work-cover]").bounding_box(), [button.bounding_box() for button in buttons]
    outside = [(name, box) for name, box in zip(names, boxes) if box["x"] < frame["x"] or box["x"] + box["width"] > frame["x"] + frame["width"] or box["y"] + box["height"] > frame["y"] + frame["height"]]
    assert not outside, f"cover {frame}: {outside}"
    buttons[2].click()
    expect(c.page.get_by_role("heading", level=1, name="Tasks")).to_be_visible()


def many(c):
    c.open("list")
    rows = c.page.locator("li[data-task]")
    assert rows.count() <= 180, rows.count()
    # Not all are drawn at once, and by scrolling every one of them is reached
    for _ in range(40):
        if rows.count() == 1000:
            break
        rows.last.scroll_into_view_if_needed()
        c.page.wait_for_timeout(150)
    expect(rows).to_have_count(1000)
    c.page.get_by_label("Search tasks").fill("Errand 777")
    expect(c.page.locator("li[data-task]")).to_have_count(1)
    c.page.get_by_label("Search tasks").fill("")
    c.tab("Calendar")
    c.sees(re.compile(r"\+ \d+ more"))
    c.shot("many-calendar")
    c.page.get_by_role("tab", name="Week", exact=True).click()
    c.shot("many-week")


def reminders(c):
    """What came due on another page: a message with Done and Later, once"""
    c.page.goto(f"{PAGE}/library", wait_until="commit")
    expect(c.page.get_by_text("2 tasks came due while the App was closed")).to_be_visible(timeout=60000)
    c.shot("missed")
    c.page.wait_for_timeout(300)
    assert c.calls("todos.missed_seen") == [{"ids": ["td_3", "td_5"]}], c.calls("todos.missed_seen")
    c.button("Open").click()
    expect(c.page.get_by_role("heading", level=1, name="Tasks")).to_be_visible()
    due = {"id": "td_2", "day": day(), "title": "Drink water", "at": at(0, "14:35"), "remind": 5, "user": "u_owner", "due": at(0, "14:30")}
    c.engine.tell("todo.due", **due)
    c.sees("In 5 minutes: Today")
    c.shot("reminder")
    c.button("In 10 minutes").click()
    expect(c.page.get_by_text("In 5 minutes: Today")).to_have_count(0)
    assert c.calls("todos.snooze") == [{"id": "td_2", "minutes": 10, "day": day()}], c.calls("todos.snooze")
    c.engine.tell("todo.due", **{**due, "snoozed": True, "remind": 0})
    c.button("Done").click()
    c.page.wait_for_timeout(300)
    assert c.calls("todos.complete") == [{"id": "td_2", "done": True, "day": day()}], c.calls("todos.complete")
    # A failed automation tells by itself; one that worked only when that is switched on
    c.engine.runs.insert(0, RUN("r7", "Backup", "failed", finished_at=at(0, "14:29"), error={"message": "The disk is full."}))
    c.engine.tell("automation.finished", automation="Stock check", run_id="r4")
    c.engine.tell("automation.failed", automation="Backup", run_id="r7")
    c.sees("Backup failed")
    c.shot("failed")
    expect(c.page.get_by_text("Stock check worked")).to_have_count(0)


def away(c):
    """The App is not in front: the system is told, and its buttons come back"""
    c.page.add_init_script("document.hasFocus = () => false; window.told = []; ServiceWorkerRegistration.prototype.showNotification = function (title, options) { told.push({ title, ...options }); return Promise.resolve(); };")
    c.page.context.grant_permissions(["notifications"], origin=PAGE)
    c.open()
    c.page.wait_for_timeout(600)
    c.engine.tell("todo.due", id="td_4", day=day(), title="Order paper", at=at(0, "17:15"), remind=0)
    c.page.wait_for_function("told.length > 0")
    told = c.page.evaluate("told[0]")
    assert told["title"] == "Order paper" and [one["title"] for one in told["actions"]] == ["Done", "In 10 minutes"], told
    c.page.evaluate("navigator.serviceWorker.dispatchEvent(new MessageEvent('message', { data: { ...told[0].data.message, action: 'snooze' } }))")
    c.page.wait_for_timeout(300)
    assert c.calls("todos.snooze") == [{"id": "td_4", "minutes": 10, "day": day()}], c.calls("todos.snooze")
    # A click leads to the task, open
    c.page.evaluate("navigator.serviceWorker.dispatchEvent(new MessageEvent('message', { data: { ...told[0].data.message, action: 'open' } }))")
    expect(c.page.get_by_role("form", name="Change Order paper")).to_be_visible()
    # Quiet hours: only the message in the App
    c.page.evaluate("localStorage.setItem('cluaiz_task_settings', JSON.stringify({ quiet: true, quietFrom: '14:00', quietTo: '15:00' }))")
    c.open()
    c.page.wait_for_timeout(600)
    c.engine.tell("todo.due", id="td_1", day=day(1), title="Send the client the update", at=at(1, "11:00"), remind=0)
    expect(c.button("Done")).to_be_visible()
    c.page.wait_for_timeout(300)
    assert c.page.evaluate("told.length") == 0


def settings(c):
    c.page.goto(f"{PAGE}/settings?tab=tasks", wait_until="commit")
    expect(c.page.get_by_text("Tasks without a time")).to_be_visible(timeout=60000)
    expect(c.page.get_by_role("status", name="Cluaiz is starting")).to_have_count(0, timeout=60000)
    c.shot("settings")
    c.page.get_by_role("button", name=re.compile("^Remind:")).click()
    c.page.get_by_text("5 minutes before", exact=True).click()
    c.page.keyboard.press("Escape")
    c.page.wait_for_timeout(300)
    assert c.engine.settings["remind"] == [0, 5], c.engine.settings
    c.page.get_by_role("switch", name="Quiet hours").click()
    c.page.get_by_label("Quiet from").fill("21:30")
    kept = json.loads(c.page.evaluate("localStorage.getItem('cluaiz_task_settings')"))
    assert kept["quiet"] and kept["quietFrom"] == "21:30", kept
    c.shot("settings-quiet")


def old_settings(c):
    c.page.goto(f"{PAGE}/settings?tab=tasks", wait_until="commit")
    expect(c.page.get_by_role("switch", name="Quiet hours")).to_be_visible(timeout=60000)
    # An Engine that keeps no tasks of a person sends no reminders: there is nothing to choose
    expect(c.page.get_by_text("Remind me", exact=True)).to_have_count(0)


def in_chat(*done, gone=()):
    """A chat whose answer used the `todos` tool: (what it did, title of the task, more of the answer)"""
    engine = Engine([*TODOS, {"title": "Call the dentist", "date": day(1), "time": "10:30", "remind": [10], "note": "Ask about the bill"}, {"title": "Old plan", "date": day(1)}, {"title": "Review the week", "date": day(1), "time": "11:00", "repeat": "FREQ=WEEKLY;BYDAY=TU"}], FLOWS, gone=gone)
    engine.days.update({("td_2", day()): {"date": day(), "time": "16:00", "done": True}, ("td_8", day(1)): {"date": day(3), "time": "09:00", "done": False}})
    find = lambda title: next(one for one in engine.todos.values() if one["title"] == title)
    calls = [{"id": f"call_{n}", "name": "todos", "status": "completed", "latencyMs": 40, "arguments": "{}", "result": json.dumps({"done": what, "task": engine.todo(find(title)), **more})} for n, (what, title, more) in enumerate(done)]
    engine.trash.update({one["id"]: engine.todos.pop(one["id"]) for one in [find(title) for what, title, _ in done if what == "deleted"]})
    stamp = int(NOW.timestamp() * 1000)
    engine.chat = [{"id": "m1", "sender": "user", "text": "Put these in my tasks", "time": "14:20", "date": stamp - 600000}, {"id": "m2", "sender": "assistant", "text": "It is in your tasks now.", "toolCalls": calls, "time": "14:20", "date": stamp - 590000}]
    return engine


ALL_DONE = [("added", "Call the dentist", {}), ("completed", "Drink water", {"day": day()}), ("moved, this day only", "Review the week", {"day": day(1), "date": day(3), "time": "09:00"}), ("deleted", "Old plan", {})]


def open_chat(c):
    c.page.goto(f"{PAGE}/?c=s_1", wait_until="commit")
    if c.page.viewport_size["width"] < 600:
        c.page.get_by_text("Plans for the week").first.click(timeout=60000)
    expect(c.page.locator("[id=msg-turn-m2]").get_by_text("It is in your tasks now.")).to_be_visible(timeout=60000)
    expect(c.page.get_by_role("status", name="Cluaiz is starting")).to_have_count(0, timeout=60000)


def chat_card(c, tag="chat"):
    open_chat(c)
    card = lambda title: c.page.get_by_role("group", name=re.compile(f": {title}$"))
    dentist = card("Call the dentist")
    for text in ("Task added", "Tomorrow, 10:30", "10 minutes before", "Ask about the bill"):
        expect(dentist).to_contain_text(text)
    expect(card("Drink water")).to_contain_text("Next: Tomorrow, 4:00 pm")
    expect(card("Drink water")).to_contain_text("Every day")
    expect(card("Review the week")).to_contain_text("Tomorrow is on Thursday, 9:00 am this time. The other days stay.")
    expect(card("Review the week")).to_contain_text("Every week on Tue")
    expect(card("Old plan")).to_contain_text("Task deleted")
    dentist.scroll_into_view_if_needed()
    c.shot(f"{tag}-cards")
    # Put right in place
    dentist.get_by_role("button", name="Edit").click()
    title = c.page.get_by_label("Title", exact=True)
    title.fill("Call the dentist about Friday")
    title.scroll_into_view_if_needed()
    c.shot(f"{tag}-edit")
    c.button("Save").click()
    edited = card("Call the dentist about Friday")
    expect(edited).to_contain_text("Tomorrow, 10:30")
    assert c.calls("todos.update")[-1]["title"] == "Call the dentist about Friday", c.calls("todos.update")
    # Deleted right on the card, and brought back there
    edited.get_by_role("button", name="Delete").click()
    expect(edited).to_contain_text("Task deleted")
    expect(edited.get_by_role("button", name="Edit")).to_have_count(0)
    c.shot(f"{tag}-deleted")
    edited.get_by_role("button", name="Bring back").click()
    expect(edited.get_by_role("button", name="Edit")).to_be_visible()
    card("Old plan").get_by_role("button", name="Bring back").click()
    expect(card("Old plan")).to_contain_text("Task brought back")
    # Only the day of a repeating task that was ticked off is opened again
    card("Drink water").get_by_role("button", name="Not done").click()
    expect(card("Drink water")).to_contain_text("Open again")
    sent = c.calls("todos.complete")[-1]
    assert sent["day"] == day() and sent["done"] is False, sent
    # What is changed elsewhere is seen here
    one = next(todo for todo in c.engine.todos.values() if todo["title"] == "Old plan")
    one.update(title="New plan", version=one["version"] + 1)
    c.engine.tell("todo.changed", id=one["id"])
    expect(card("New plan")).to_be_visible()
    edited.get_by_role("button", name="Open in Tasks").click()
    expect(c.page.get_by_role("heading", level=1, name="Tasks")).to_be_visible()


def chat_old(c):
    """An Engine that cannot say how the task is now: the card shows the answer as it was, without buttons that fail"""
    open_chat(c)
    dentist = c.page.get_by_role("group", name="Task added: Call the dentist")
    expect(dentist).to_contain_text("Tomorrow, 10:30")
    expect(dentist.get_by_role("button")).to_have_count(0)
    c.shot("chat-old")


def looks(c, tag):
    c.open()
    c.shot(f"{tag}-today")
    c.open("list")
    c.shot(f"{tag}-list")
    c.open("calendar")
    expect(c.page.locator("[data-day-button]").first).to_be_visible()
    c.shot(f"{tag}-month")
    c.page.locator(f"[data-day-button='{day()}']").click()
    c.shot(f"{tag}-month-day")
    c.page.get_by_role("tab", name="Week", exact=True).click()
    c.shot(f"{tag}-week")


class ZuluEngine(Engine):
    """next_at as the Engine writes it (automation/core trigger time_text): UTC with milliseconds"""

    def call(self, method, p):
        out = super().call(method, p)
        if method == "automations.list" and "result" in out:
            for flow in out["result"]["automations"]:
                for trigger in flow["triggers"]:
                    when = datetime.fromisoformat(trigger["next_at"]).astimezone(timezone.utc)
                    trigger["next_at"] = when.strftime("%Y-%m-%dT%H:%M:%S.000Z")
        return out


def double_asks():
    engine = FULL()
    first = engine.asks[0]
    engine.asks = [first, {**first, "id": "ask_second", "principal": "automation:C:/work:zz", "target": first["target"].replace("newsletter", "invoice"), "created_at": at(0, "14:25")}]
    engine.runs = []
    engine.jobs = []
    return engine


def double_approve(c):
    """A double click on Approve answers only the first question, never the next one that slides into its place"""
    c.open()
    waiting = c.group("Waiting for you")
    expect(waiting).to_contain_text("Send the newsletter to 212 people?")
    expect(waiting).to_contain_text("Send the invoice to 212 people?")
    box = waiting.get_by_role("button", name="Approve").first.bounding_box()
    x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
    c.page.mouse.click(x, y)
    c.page.wait_for_timeout(350)
    c.page.mouse.click(x, y)
    c.page.wait_for_timeout(500)
    assert c.calls("approvals.approve") == [{"approval_id": "ap_1"}], c.calls("approvals.approve")
    expect(waiting).to_contain_text("Send the invoice to 212 people?")
    second = waiting.get_by_role("button", name="Approve").first
    expect(second).to_be_enabled(timeout=5000)
    second.click()
    expect(waiting).to_have_count(0)
    assert c.calls("approvals.approve") == [{"approval_id": "ap_1"}, {"approval_id": "ask_second"}], c.calls("approvals.approve")


def concurrent_edit(c):
    """Saving only a note sends only the note and keeps a remote title/time; a conflicting edit still warns"""
    c.open("list")
    one = next(todo for todo in c.engine.todos.values() if todo["title"] == "Order paper")
    c.row("Order paper").get_by_role("button", name="Order paper", exact=True).click()
    form = c.page.get_by_role("form")
    expect(form).to_be_visible()
    one.update(title="Order paper and ink", time="18:00", version=one["version"] + 1)
    c.engine.tell("todo.changed", id=one["id"])
    c.page.wait_for_timeout(1000)
    form.get_by_label("Note").fill("my note")
    form.get_by_role("button", name="Save").click()
    expect(form).to_have_count(0)
    sent = c.calls("todos.update")[-1]
    assert sent.get("note") == "my note" and "title" not in sent and "time" not in sent, sent
    assert (one["title"], one["time"], one["note"]) == ("Order paper and ink", "18:00", "my note"), one
    # Conflicting edit on the same field is refused and keeps the remote value
    c.row("Order paper and ink").get_by_role("button", name="Order paper and ink", exact=True).click()
    form = c.page.get_by_role("form")
    expect(form).to_be_visible()
    one.update(title="Order paper and pens", version=one["version"] + 1)
    c.engine.tell("todo.changed", id=one["id"])
    c.page.wait_for_timeout(1000)
    form.get_by_label("Title").fill("My own title")
    form.get_by_role("button", name="Save").click()
    c.sees("changed somewhere else")
    assert one["title"] == "Order paper and pens", one


def form_moved(c):
    """When an open task moves to another day elsewhere, its open form stays with the typed note"""
    c.open("list")
    one = next(todo for todo in c.engine.todos.values() if todo["title"] == "Order paper")
    c.row("Order paper").get_by_role("button", name="Order paper", exact=True).click()
    form = c.page.get_by_role("form")
    form.get_by_label("Note").fill("a long note")
    one.update(date=day(1), version=one["version"] + 1)
    c.engine.tell("todo.changed", id=one["id"])
    c.page.wait_for_timeout(1200)
    expect(c.page.get_by_role("form")).to_have_count(1)
    expect(form.get_by_label("Note")).to_have_value("a long note")
    form.get_by_role("button", name="Save").click()
    expect(c.page.get_by_role("form")).to_have_count(0)
    assert one["date"] == day(1) and one["note"] == "a long note", one


def card_deleted(c):
    """After visiting Tasks and returning to the chat, a changed task uses the new version and a deleted one shows Task deleted"""
    open_chat(c)
    c.page.get_by_role("group", name=re.compile("dentist")).get_by_role("button", name="Open in Tasks").click()
    expect(c.page.get_by_role("heading", level=1, name="Tasks")).to_be_visible()
    expect(c.page.get_by_role("form", name="Change Call the dentist")).to_be_visible()
    # Navigate back via SPA history so the in-memory store stays populated
    c.page.go_back()
    c.page.wait_for_timeout(600)
    if "c=s_1" not in c.page.url:
        c.page.evaluate("history.pushState({}, '', '/?c=s_1'); window.dispatchEvent(new PopStateEvent('popstate', { state: {} }))")
    card = c.page.get_by_role("group", name=re.compile("Call the dentist"))
    expect(card).to_be_visible(timeout=20000)
    one = next(todo for todo in c.engine.todos.values() if todo["title"] == "Call the dentist")
    one["version"] += 1
    c.engine.tell("todo.changed", id=one["id"])
    c.page.wait_for_timeout(600)
    card.get_by_role("button", name="Edit").click()
    c.page.get_by_label("Note").fill("updated")
    c.button("Save").click()
    expect(card).to_be_visible()
    assert c.calls("todos.update")[-1]["version"] == 2, c.calls("todos.update")
    expect(c.page.get_by_text("changed somewhere else")).to_have_count(0)
    c.engine.trash[one["id"]] = c.engine.todos.pop(one["id"])
    c.engine.tell("todo.deleted", id=one["id"])
    deleted = c.page.get_by_role("group", name=re.compile("dentist")).first
    expect(deleted).to_contain_text("Task deleted", timeout=10000)
    expect(deleted.get_by_role("button", name="Bring back")).to_be_visible()
    for btn in ("Done", "Edit", "Delete"):
        expect(deleted.get_by_role("button", name=btn)).to_have_count(0)


def engine_updated(c):
    """If the Engine restarts with todos.* added while the App is open, the Tasks page detects it without reload"""
    c.open()
    c.sees("Your own tasks and reminders need a newer Engine.")
    away = {"on": True}
    real = c.engine.answer

    def answer(route):
        if away["on"] and route.request.url.startswith(ENGINE):
            return route.abort()
        return real(route)

    c.page.context.unroute_all(behavior="ignoreErrors")
    c.page.context.route(re.compile(r"^https?://(?!localhost:1420/)"), answer)
    for route, *_ in c.engine.waiting:
        try:
            route.abort()
        except Exception:
            pass
    c.engine.waiting = []
    c.page.wait_for_timeout(5000)
    c.engine.gone = ()
    away["on"] = False
    expect(c.page.get_by_text("need a newer Engine")).to_have_count(0, timeout=20000)
    expect(c.button("New task").first).to_be_visible()
    assert len(c.calls("todos.list")) > 0, c.engine.sent


def flow_dedup(c):
    """UTC .000Z next_at and local-offset planned.between for the same instant show as one row"""
    c.open()
    c.page.wait_for_timeout(900)
    expect(c.group("Today").locator("li").filter(has_text="Daily report")).to_have_count(1)
    c.tab("Calendar")
    c.page.wait_for_timeout(1200)
    c.page.locator(f"[data-day-button='{day()}']").click()
    c.page.wait_for_timeout(600)
    expect(c.page.locator("li[data-task]").filter(has_text="Daily report")).to_have_count(1)


def wait_calm(c, ms):
    """Waits `ms`, answering any `system.events` long-poll after 15 s just as the real Engine does when wait_ms expires"""
    end = time.monotonic() + ms / 1000.0
    while True:
        left = end - time.monotonic()
        if left <= 0:
            break
        now = time.monotonic()
        still = []
        for entry in c.engine.waiting:
            route, body, headers = entry
            if now - c.engine.held_since[id(route)] >= 14.5:
                try:
                    route.fulfill(json={"jsonrpc": "2.0", "id": body["id"], "result": c.engine.page_of(body["params"])}, headers=headers)
                except Exception:
                    pass
            else:
                still.append(entry)
        c.engine.waiting = still
        c.page.wait_for_timeout(int(min(500, left * 1000)))


def calm_polling(c):
    """A single running automation does not hammer runs, work or planned.between while Today or Calendar is open"""
    c.open()
    wait_calm(c, 3000)
    c.engine.sent.clear()
    wait_calm(c, 20000)
    runs_today, jobs_today = len(c.calls("automations.runs")), len(c.calls("work.list"))
    assert runs_today <= 4 and jobs_today <= 2, f"today polling: runs={runs_today}, jobs={jobs_today}"
    c.tab("Calendar")
    wait_calm(c, 2500)
    c.engine.sent.clear()
    wait_calm(c, 20000)
    planned_cal, runs_cal = len(c.calls("planned.between")), len(c.calls("automations.runs"))
    assert planned_cal == 0 and runs_cal <= 4, f"calendar polling: planned={planned_cal}, runs={runs_cal}"


MISSED = [{"id": "td_3", "day": day(-2), "title": "Pay the electricity bill", "at": at(-2), "remind": 0, "times": 1}, {"id": "td_5", "day": None, "title": "Read the book about gardens", "at": None, "remind": 0, "times": 1}]
OLD = ("todos.", "planned.", "work.all")
CASES = {
    "today": (today, FULL), "own": (own, Engine), "rhythm": (rhythm, Engine), "calendar": (calendar, FULL), "empty": (empty, Engine), "old-engine": (old, lambda: FULL(gone=OLD)),
    "finished": (finished, lambda: Engine([*TODOS, {"title": "Paid the rent", "date": day(-1), "done_at": at(-1, "10:00")}], FLOWS, RUNS)), "project": (project, FULL),
    "many": (many, lambda: Engine([{"title": f"Errand {n} ", "date": day(n % 40), "time": f"{8 + n % 12:02}:{n % 4 * 15:02}"} for n in range(1000)])),
    "reminders": (reminders, lambda: FULL(missed=MISSED)), "away": (away, FULL), "settings": (settings, FULL), "old-settings": (old_settings, lambda: FULL(gone=OLD)),
    "chat-card": (chat_card, lambda: in_chat(*ALL_DONE)), "chat-old": (chat_old, lambda: in_chat(ALL_DONE[0], gone=OLD)),
    "double-approve": (double_approve, double_asks), "concurrent-edit": (concurrent_edit, FULL), "form-moved": (form_moved, FULL),
    "card-deleted": (card_deleted, lambda: in_chat(("added", "Call the dentist", {}))),
    "engine-updated": (engine_updated, lambda: FULL(gone=OLD)), "flow-dedup": (flow_dedup, lambda: ZuluEngine(TODOS, FLOWS)),
    "calm-polling": (calm_polling, FULL),
}


def run():
    with sync_playwright() as runtime:
        browser = runtime.chromium.launch(channel=os.environ.get("CHANNEL", "msedge"))
        jobs = [(name, check, make, 1440, "dark") for name, (check, make) in CASES.items()]
        jobs += [(f"look-{w}-{theme}", lambda c, tag=f"look-{w}-{theme}": looks(c, tag), FULL, w, theme) for w, theme in [(390, "dark"), (1024, "light"), (390, "light"), (1440, "light")]]
        jobs += [(f"cover-{w}", cover, FULL, w, "dark") for w in (390, 320, 1440)]
        jobs += [("chat-card-390", lambda c: chat_card(c, "chat-390"), lambda: in_chat(*ALL_DONE), 390, "light")]
        for name, check, make, width, theme in jobs:
            if ONLY not in name:
                continue
            engine, errors = make(), []
            context = browser.new_context(viewport={"width": width, "height": 900}, locale="en-IN")
            home = re.escape(PAGE.split("://")[1])
            context.route(re.compile(r"^https?://(?!" + home + "/)"), engine.answer)
            context.route_web_socket(re.compile(r"^wss?://(?!" + home + "/)"), lambda socket: None)
            context.add_init_script(f"""if (window === top) {{ localStorage.setItem('cluaiz_connection_fallback', JSON.stringify({{ protocol: 'http', host: '127.0.0.1', port: 8027 }}));
                localStorage.setItem('cluaiz-theme-storage', JSON.stringify({{ state: {{ theme: '{theme}' }}, version: 5 }})); }}""")
            page = context.new_page()
            page.clock.set_fixed_time(NOW)
            page.set_default_timeout(12000)
            expect.set_options(timeout=12000)
            page.set_default_navigation_timeout(60000)
            page.on("pageerror", lambda error: errors.append(str(error)))
            broken = []  # Said with a failure: an App that does not start because of a file that is being edited
            page.on("response", lambda answer: answer.status >= 500 and broken.append(answer.url))
            page.on("requestfailed", lambda asked: asked.url.startswith(PAGE) and broken.append(asked.url))
            try:
                check(Check(page, engine))
                assert not errors, errors
                print("PASS", name, flush=True)
            except Exception as problem:
                if OUT:
                    OUT.mkdir(parents=True, exist_ok=True)
                    page.screenshot(path=OUT / f"FAIL-{name}.png")
                print("FAIL", name, str(problem)[:900], errors[:3], broken[:3], flush=True)
                run.failed = True
            for route, *_ in engine.waiting:
                route.abort()
            context.close()
        browser.close()


run.failed = False
if __name__ == "__main__":
    run()
    sys.exit(run.failed)
