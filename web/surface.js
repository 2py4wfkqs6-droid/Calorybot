// Display the female anatomy in its neutral pose, or highlight groups during the exercise.
export function surface(db, layer, selected, study, showDetail, highlight, ex, depth=0, thighDepth=0) {
 const lookup=[], detail=new Set(db.hide);
 for(const a of db.items)for(const id of a.cells)lookup[id]=a;
 const active=new Set(selected?.ids||[]), bone=layer==='skeleton';
 const expanded=showDetail||[...active].some(i=>detail.has(i-1)||i-1===198||i-1===199);
 const classes=key=>new Set(ex[key].flatMap(k=>db.muscles[k]||[]));
 const primary=classes('primary'),secondary=classes('secondary'),hold=classes('support');
 const bands=new Set([198,199,252,253,418,419,420,421]);
 return i=>{
   const id=i-1,it=lookup[id];
   if(!bone&&!expanded&&((id>=452&&id<=479)||(id>=500&&id<=507)))return [0,0];
   if(!it)return;
   // Peel the paired abdominal surfaces together while keeping the midline landmark.
   const cell=id-id%2;
   if(!active.has(i)){
     if(thighDepth>0&&(cell===202||cell===204))return;
     if(thighDepth>1&&(cell===232||cell===234))return;
     if((cell===188||cell===606)&&depth>0)return;
     if(cell===602&&depth!==1)return;
     if(cell===604&&depth!==2)return;
   }
   const muscle=it.layer==='muscles',isBone=it.layer==='bones';
   if(bone&&!isBone&&id!==342&&id!==343)return;
   if(!bone&&!expanded&&!active.has(i)&&(detail.has(id)||bands.has(id)))return;
   if(!bone&&expanded&&[260,261,290,291,292,293,294,295,296,297].includes(id)&&!active.has(i))return;
   let value=0,blue=0;
   if(selected)value=active.has(i)?255:muscle?27:0;
   else if(study&&!bone)value=muscle?235:0;
   else if(highlight!=='all'&&!bone){
      if(primary.has(id))value=255;
      else if(secondary.has(id))value=highlight==='roles'?148:(id===202||id===203?212:0);
      else if(hold.has(id)&&highlight==='roles'){blue=255;value=168}
   }
   if(study&&!bone&&thighDepth>0&&!selected&&muscle)value=cell===608?255:52;
   return [value,muscle?255:60,blue,it.sides[0]?255:128]
 }
}
