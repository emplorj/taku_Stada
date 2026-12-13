const fs=require('node:fs'), vm=require('node:vm');
const code=fs.readFileSync('js/satasupe-enemies.js','utf8');
const stub=`
const assert=(ok, why)=>{if(!ok)throw Error(why)};
const view={innerHTML:''}, palette={value:''};
const field={value:'',type:'text',getAttribute:()=>'ability.culture'};
const form={querySelectorAll:(s)=>s==='[data-field]'?[field]:[],querySelector:()=>null};
const document={body:{classList:{contains:(name)=>name==='satasupe-enemies-page'}},getElementById:(id)=>({enemyEditorForm:form,enemyViewContent:view,enemyViewChatPaletteText:palette}[id]??null)};
const window={location:{origin:'https://example.test',pathname:'/satasupe_enemies'},EnemiesShared:{getByPath:(o,path,d)=>path.split('.').reduce((v,k)=>v?.[k],o)??d,setByPath:(o,path,v)=>{const a=path.split('.');o[a[0]][a[1]]=v;}}};
class HTMLInputElement {}
class HTMLButtonElement {}
class HTMLTextAreaElement {}
class HTMLSelectElement {}
`;
const verify=`
for(const value of ['－','-','−',' － ',1,4,undefined]){
  globalThis.verifiedCultureCases=(globalThis.verifiedCultureCases||0)+1;
  const sheet=createSheetTemplate();sheet.name='Test';sheet.author='Test';sheet.is_public=true;
  if(value===undefined)delete sheet.ability.culture;else sheet.ability.culture=value;
  const d=buildKomaCharacterJson(sheet).data,dash=typeof value==='string', expected=dash?'－':String(value??1);
  assert(d.params.find(p=>p.label==='教養').value===expected,'export param '+value);
  assert(d.memo.includes('【教養】'+expected),'export memo '+value);
  assert(d.commands.includes('教養判定')===!dash,'command availability '+value);
  assert(d.commands.includes('戦闘判定'),'other command');
  const imported=convertKomaJsonToSheet({data:d});
  assert(imported.ability.culture===(dash?'－':value??1),'import '+value);
  assert(toApiEnemy(imported).data.sheet.ability.culture===imported.ability.culture,'storage '+value);
  state.sheets=[sheet];state.selectedId=sheet.id;state.viewMode=true;fillForm(sheet);
  if(dash){
    assert(field.value==='－','Editor reads marker');
    field.value='-';readFormToSheet(sheet,{silent:true});
    assert(sheet.ability.culture==='－','Form save canonicalizes marker');
    renderEnemyView();assert(view.innerHTML.includes('<span>教養</span><b>－</b>'),'view preserves marker');
    assert(!palette.value.includes('教養判定'),'view command hidden');
    assert(pickExp(ENV_EXP_TABLE,value)===0,'no culture XP');
    field.value='４';readFormToSheet(sheet,{silent:true});
    assert(sheet.ability.culture===4,'can re-enable with numeric input');
  }
}
`;
if(!code.includes('  void boot();'))throw Error('Unexpected baseline');
const context={};
vm.runInNewContext(stub+code.replace('  void boot();',verify),context);
if(context.verifiedCultureCases!==7)throw Error('Culture assertions did not execute');
console.log('PASS — 7 culture variants, view/editor/Koma/palette/import/storage');
