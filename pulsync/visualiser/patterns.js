// Exchange format is a single four-voice bar, independent of Studio storage.
const PULSYNC = Object.freeze({
  version:'Stage 3', bpm:90, rate:44100, frames:5703600,
  voices:Object.freeze(['kick','snare','bass','hihat']), counts:[48,96,48,16]
});

function checkPattern(data) {
  const {format,bpm,voices,steps,cells}=data||{};
  if(format!=='pulsync-bar-v1'||Object.keys(data).length!==5||steps!==16||bpm!==PULSYNC.bpm||
     JSON.stringify(voices)!==JSON.stringify(PULSYNC.voices)||
     !Array.isArray(cells)||cells.length!==4||
     !cells.every(r=>Array.isArray(r)&&r.length===16&&r.every(v=>
       Number.isFinite(v)&&v>=0&&v<=1&&(v===0||Math.fround(v)>0))))
    throw Error('Expected a PULSYNC bar at 90 BPM with four named voices and 16 velocities from 0 to 1 per voice.');
  return cells.map(row=>row.slice());
}

function barFile(cells) {
  const data={format:'pulsync-bar-v1',bpm:PULSYNC.bpm,voices:PULSYNC.voices,steps:16,cells};
  checkPattern(data);
  return data;
}

function authoredEvents(events) {
  return events.length===208 && events[0].s===64 && events[207].s===127.5 &&
    PULSYNC.counts.every((count,v)=>events.filter(e=>e.v===v).length===count);
}

function downloadJSON(name,data) {
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  link.download=name+'.json';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}

function validCalibration(values) {
  const [base,full,threshold,hysteresis,seconds]=values;
  return values.length===5&&values.every(Number.isFinite)&&base>=0&&full<=1&&full>base&&
    threshold<=1&&threshold>hysteresis&&hysteresis>0&&seconds>0&&
    Math.ceil(seconds*PULSYNC.rate)<=0xffffffff;
}

function setupMeasurements($,current) {
  const stages=['No contact','Light contact','Normal pressure','Firm comfortable pressure','Release','Background vibration'];
  const fields=['Baseline','Full scale','Threshold','Hysteresis','Debounce (s)'];
  const form=$('#measure');
  const records=[];
  const inputs=fields.map(name=>{
    const label=document.createElement('label');
    label.textContent=name+' ';
    const input=document.createElement('input');
    input.type='number';input.step='any';
    label.append(input);form.append(label);
    return input;
  });
  const values=()=>inputs.map(i=>i.valueAsNumber);
  function update(){
    const any=inputs.some(i=>i.value!=='');
    $('#bounds').classList.toggle('invalid',any&&!validCalibration(values()));
    $('#bounds').textContent=!any?'Draft uncalibrated':validCalibration(values())?
      'Valid draft · not applied':'Invalid draft · check all five values';
    $('#capture').textContent=records.length<6?'Capture '+stages[records.length]:'Six phases captured';
    $('#captures').textContent=records.map(r=>r.phase+' · '+r.raw).join('  /  ');
  }
  form.oninput=update;
  $('#capture').onclick=()=>{
    const s=current();
    if(!s||!s.fsr_acquiring||!s.fsr_valid||![s.fsr_raw,s.fsr_filtered].every(v=>Number.isFinite(v)&&v>=0&&v<=1)||
       records.length>=6||records.at(-1)?.revision===s.revision)return;
    records.push({phase:stages[records.length],time:new Date().toISOString(),revision:s.revision,
      raw:s.fsr_raw,filtered:s.fsr_filtered,min:s.fsr_min,max:s.fsr_max,range:s.fsr_range});
    update();
  };
  $('#resetMeasures').onclick=()=>{
    if(!confirm('Erase the local measurement draft? Native calibration stays unchanged.'))return;
    records.length=0;inputs.forEach(i=>i.value='');update();
  };
  $('#saveMeasures').onclick=()=>downloadJSON('pulsync-A2-draft',{
    source:'Browser observations · unverified',records,
    proposed:validCalibration(values())?Object.fromEntries(fields.map((k,i)=>[k,values()[i]])):null
  });
  update();
  return s=>{
    $('#capture').disabled=!s?.fsr_acquiring||!s.fsr_valid||records.length>=6||records.at(-1)?.revision===s.revision;
  };
}

// Keep a damaged save intact instead of overwriting it with the starter song.
function validStudio(st) {
  const index=n=>Number.isInteger(n)&&n>=0&&n<8;
  const unit=n=>Number.isFinite(n)&&n>=0&&n<=1;
  return st && index(st.view)&&index(st.sel)&&[16,32].includes(st.len)&&
    ['v','p','c'].includes(st.lane)&&Array.isArray(st.ch)&&st.ch.length===8&&
    st.ch.every(c=>c&&unit(c.vol)&&Number.isFinite(c.pan)&&Math.abs(c.pan)<=1)&&
    Array.isArray(st.pats)&&st.pats.length===8&&st.pats.every(p=>Array.isArray(p)&&
      p.length===8&&p.every(row=>Array.isArray(row)&&row.length===32&&row.every(c=>
        c&&unit(c.v)&&unit(c.c)&&Number.isFinite(c.p)&&[0,1,true,false].includes(c.o))))&&
    (st.clips===undefined||Array.isArray(st.clips)&&st.clips.every(c=>c&&index(c.p)&&
      Number.isInteger(c.l)&&c.l>=0&&c.l<4&&Number.isInteger(c.bar)&&c.bar>=0&&
      Number.isInteger(c.n)&&c.n>0));
}
