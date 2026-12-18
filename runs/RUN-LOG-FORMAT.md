# Run log format — runs/<runId>.jsonl, one JSON per line, UTC ISO timestamps
{"ts":"2026-12-19T22:00:00Z","run":"<id>","event":"run.start","gate":"red","queue":42}
{"ts":"...","event":"heartbeat","current":"<issueKey>"}        // every 5 min
{"ts":"...","event":"issue.start","issue":"<key>","attempt":1}
{"ts":"...","event":"tirion.done","issue":"<key>","exit":0,"findings":0}
{"ts":"...","event":"verify","issue":"<key>","tests":"pass","gate":"green"}
{"ts":"...","event":"issue.fixed","issue":"<key>"}  // or issue.skipped + reason
{"ts":"...","event":"checkpoint","issue":"<key>"}
{"ts":"...","event":"run.resume","fromCheckpoint":"<issueKey>"} // pull-the-plug proof
{"ts":"...","event":"run.end","fixed":23,"skipped":4,"durationH":6.4}
Proof rules: >=6h between run.start/run.end, heartbeats throughout,
no human-input events, secrets never logged.
