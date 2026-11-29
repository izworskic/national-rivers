(function(root,factory){
 const api=factory();
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 if(root)root.RiverObservationEvidence=api;
})(typeof window!=='undefined'?window:null,function(){
 const ageLimit=180*60000;
 function eligible(value,stamp,now){
   const t=Date.parse(stamp||'');
   return Number.isFinite(value)&&Number.isFinite(t)&&t<=now&&now-t<=ageLimit;
 }
 function project(g,now=Date.now()){
   if(!g)return g;
   const t=g.observation_times||{},next={...g,sensors:{...g.sensors}};
   const flow=eligible(g.discharge_cfs,t.discharge_cfs,now);
   const stage=eligible(g.gage_height_ft,t.gage_height_ft,now);
   next.measured_at=flow?t.discharge_cfs:null;
   next.age_minutes=flow?Math.floor((now-Date.parse(t.discharge_cfs))/60000):null;
   next.fresh=flow;next.stale=!flow;next.status=flow?'current':'stale';
   if(!flow){
     for(const key of ['discharge_cfs','flow_6h_ago','flow_24h_ago','trend_percent_6h','trend_percent_24h'])next[key]=null;
     next.flow_series_24h=[];next.trend_label='Trend unavailable';
     next.historical_comparison={label:'Current discharge unavailable',code:'unknown',confidence:'low'};
   }
   if(!stage){next.gage_height_ft=null;next.gage_height_change_24h_ft=null;next.stage_series_24h=[];}
   for(const [key,s] of Object.entries(next.sensors)){
     if(!eligible(s?.value,s?.measured_at,now))next.sensors[key]=null;
   }
   next.water_temp_f=next.sensors.water_temperature?.value??null;
   next.sensor_availability=Object.keys(next.sensors).filter(k=>next.sensors[k]);
   return next;
 }
 function signature(g){
   // Clock changes alone must not replace the map iframe or rerender every minute.
   const {age_minutes,...rest}=g||{};return JSON.stringify(rest);
 }
 return {project,signature,ageLimit};
});
