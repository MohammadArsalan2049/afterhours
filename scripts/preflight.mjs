// Zero-Gemini preflight for official run. Never reads token contents.
import { statSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
const offline = process.argv.includes("--offline");
let fail = 0;
const check = (name, ok, detail="") => { console.log(`${ok?"PASS":"FAIL"} ${name}${detail?" — "+detail:""}`); if(!ok) fail++; };
check("node>=22", Number(process.versions.node.split(".")[0]) >= 22, process.version);
const homeMode = statSync(homedir()).mode & 0o777;
check("home not group/other-writable (Tirion)", (homeMode & 0o022) === 0, "mode "+homeMode.toString(8)+" — run: chmod go-w ~");
check("tirion binary", existsSync(join(homedir(),".local","bin","tirion")));
const tok = join(homedir(),".afterhours","github-token");
check("github token file exists, 600", existsSync(tok) && (statSync(tok).mode & 0o777) === 0o600, existsSync(tok)?"mode "+(statSync(tok).mode&0o777).toString(8):"missing");
check("diff-review OFF by default", !process.argv.includes("--diff-review"));
console.log("PLAN freeze 11:00 IST 20Dec tag pre-official-20dec; rollback=revert to tag if red by 13:00; RPD reset 13:30 IST; ONE smoke fix after 13:30 (<=6 RPD), then NO Gemini spend until 19:00 official; official NIGHT_RPD_ALREADY_USED=9 (smoke<=6 + triage<=3), RPD guard parks at 400/500.");
if (!offline) {
  for (const proj of ["MohammadArsalan2049_afterhours","MohammadArsalan2049_afterhours-target"]) {
    try {
      const r = await fetch(`https://sonarcloud.io/api/issues/search?organization=mohammadarsalan2049&projects=${proj}&resolved=false&ps=1`);
      const j = await r.json();
      console.log(`SONAR ${proj} open=${j.total}`);
      if (proj.endsWith("afterhours")) check("afterhours Sonar 0 open", j.total===0);
      else check("target queue >=18 preserved", j.total>=18, String(j.total));
      const g = await (await fetch(`https://sonarcloud.io/api/qualitygates/project_status?projectKey=${proj}`)).json();
      console.log(`SONAR ${proj} gate=${g.projectStatus?.status}`);
      if (proj.endsWith("afterhours")) check("afterhours gate OK", g.projectStatus?.status==="OK");
    } catch(e){ check("sonar reachable "+proj,false,String(e.message??e)); }
  }
}
process.exit(fail?1:0);
