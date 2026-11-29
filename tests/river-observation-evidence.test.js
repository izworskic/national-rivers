const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../public/assets/river-observation-evidence.js');
const {normalize}=require('../api/national-rivers.js')._test;
const now=Date.parse('2026-11-29T22:00:00Z'),H=3600000,at=ms=>new Date(now+ms).toISOString();
const site={id:'04157000',name:'Saginaw River',latitude:43.43,longitude:-83.94,distance_miles:2};
function obs(parameter_code,value,time,unit_of_measure){
 return {type:'Feature',properties:{monitoring_location_id:'USGS-'+site.id,time_series_id:'ts-'+parameter_code,parameter_code,value:String(value),time,unit_of_measure,approval_status:'Provisional',qualifier:null}};
}
test('national flow age is not promoted by a newer stage or temperature observation',()=>{
 const g=normalize({type:'FeatureCollection',features:[obs('00060',0,at(-3*H+1000),'ft^3/s'),obs('00065',2.5,at(-2*H),'ft'),obs('00010',10,at(-H),'degC')]},[site])[0];
 assert.equal(g.measured_at,at(-3*H+1000));assert.equal(g.latest_observed_at,at(-H));
 assert.equal(g.observation_times.gage_height_ft,at(-2*H));assert.equal(g.sensors.water_temperature.measured_at,at(-H));
 assert.equal(E.project(g,now).discharge_cfs,0);
 const later=E.project(g,now+2000);
 assert.equal(later.discharge_cfs,null);assert.equal(later.measured_at,null);assert.equal(later.fresh,false);
 assert.equal(later.gage_height_ft,2.5);assert.equal(later.water_temp_f,50);assert.equal(later.trend_percent_6h,null);
 assert.equal(later.historical_comparison.code,'unknown');
 const afterStage=E.project(g,now+H+1000);assert.equal(afterStage.gage_height_ft,null);assert.equal(afterStage.water_temp_f,50);
 assert.equal(E.project(g,now+2*H+1000).water_temp_f,null);
});
test('missing and future clocks cannot renew current discharge',()=>{
 for(const stamp of [null,at(1000),at(-4*H)])assert.equal(E.project({discharge_cfs:100,measured_at:at(0),observation_times:{discharge_cfs:stamp},sensors:{}},now).discharge_cfs,null);
});
