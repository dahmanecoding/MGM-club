import test from "node:test";
import assert from "node:assert/strict";
import {parseBattlePhotoRoute,validBattlePhotoPath,battlePhotoThumb,battlePhotoError} from "../src/battle-photo.js";
const id="e0b685fc-573c-4501-be4e-2b9dc06ed638";
test("battle photo routes accept only a canonical match UUID",()=>{
  assert.deepEqual(parseBattlePhotoRoute("battle-photo/"+id.toUpperCase()),{matchId:id});
  for(const s of ["battle-photo","battle-photo/not-a-uuid","battle-photo/"+id+"/edit","my-games"])
    assert.equal(parseBattlePhotoRoute(s),null);
});
test("approved thumbnails use only flat opaque asset paths, never remote or signed URLs",()=>{
  assert.equal(validBattlePhotoPath(id+".jpg"),true);
  assert.match(battlePhotoThumb(id+".jpg"),/alt="Foto della battaglia" data-battle-photo=/);
  for(const path of [id+".png",id+"/other.jpg","../secret.jpg","https://example.com/image.jpg",id+'.jpg?token=sample','"><img src=x>',null]){
    assert.equal(validBattlePhotoPath(path),false);
    assert.equal(battlePhotoThumb(path),"");
  }
});
test("stale photo reviews ask the participant to reload",()=>{
  assert.match(battlePhotoError({code:"CP001"}),/Riapri la pagina/);
});
