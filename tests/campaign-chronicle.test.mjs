import test from "node:test";
import assert from "node:assert/strict";
import {chronicleReportFields, reportChroniclePayload, chronicleMessage} from "../src/campaign-chronicle.js";
const entry = {revision:"snapshot",state:"changes",location_id:"cursed_seed",recap:"<script>hello</script>",correction:"<img src=x>"};
test("old reports can have no chronicle without introducing new data",()=>{
  assert.equal(reportChroniclePayload({elements:{}},null),null);
  const elements={is_path_to_glory:{checked:true},chronicle_location:{value:""},chronicle_recap:{value:""}};
  assert.equal(reportChroniclePayload({elements},null),null);
});
test("chronicle carries the agreed location, trimmed recap and expected version",()=>{
  const elements={is_path_to_glory:{checked:true},chronicle_location:{value:"maze"},chronicle_recap:{value:" Notes "}};
  assert.deepEqual(reportChroniclePayload({elements},entry),{p_location_id:"maze",p_recap:"Notes",p_expected:"snapshot"});
  elements.is_path_to_glory.checked=false;
  assert.deepEqual(reportChroniclePayload({elements},entry),{p_location_id:null,p_recap:"",p_expected:"snapshot"});
});
test("campaign values and correction text are safely escaped in the editor",()=>{
  const html=chronicleReportFields(entry);
  assert.match(html,/value="cursed_seed" selected>Semenza maledetta/);
  assert.match(html,/&lt;script&gt;hello&lt;\/script&gt;/);
  assert.match(html,/&lt;img src=x&gt;/);
  assert.doesNotMatch(html,/<script>|<img src=x>/);
  assert.match(chronicleMessage({code:"CR001"}),/Riapri la pagina/);
});
