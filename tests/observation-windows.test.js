'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { normalize } = require('../api/national-rivers')._test;
const { assess } = require('../public/assets/paddle-window');
const now = Date.parse('2026-12-19T15:00Z');
const site = { id: '04174500' };
const time = m => new Date(now - m * 60000).toISOString();
const flow = (m, value, extra = {}) => ({ properties: {
  monitoring_location_id: 'USGS-' + site.id, parameter_code: '00060', time_series_id: 'a',
  time: time(m), value, unit_of_measure: 'ft^3/s', ...extra
} });
const read = (...features) => normalize({ features }, [site], now)[0];

test('short or conflicting histories never stand in for elapsed hours', () => {
  const last = flow(0, 220);
  for (const records of [[], [flow(60,160)], [flow(359,160)], [flow(361,160)],
    [flow(360,160),flow(360,170)], [flow(360,160,{time_series_id:'b'})],
    [flow(360,160,{monitoring_location_id:'USGS-04157000'})], [flow(360,0)]]) {
    const g = read(last, ...records);
    assert.equal(g.trend_label, 'Trend unavailable');
    assert.equal(g.trend_percent_6h, null);
    assert.equal(g.trend_percent_24h, null);
  }
  const full = read(last, flow(360,160),flow(360,160),flow(1440,200));
  assert.equal(full.trend_percent_6h,38);
  assert.equal(full.flow_6h_at,time(360));
  assert.equal(full.trend_percent_24h,10);
  assert.equal(full.trend_label,'Rising');
});
test('keep a measured zero, withhold bad readings and handle recovery', () => {
  for (const value of [null, true, '', ' ', 'Ice', -999999, Infinity]) assert.equal(read(flow(0,value)),undefined);
  assert.equal(read(flow(0,220,{unit_of_measure:'m3/s'})),undefined);
  assert.equal(read(flow(-1,220)),undefined);
  assert.equal(read(flow(0,220),flow(0,225,{time_series_id:'b'})),undefined);
  assert.equal(read(flow(0,'0')).discharge_cfs,0);
  assert.equal(read(flow(0,-25),flow(360,10)).trend_percent_6h,null);
  const latest = read(flow(-1,500),flow(0,220),flow(180,100,{time_series_id:'b'}));
  assert.equal(latest.discharge_cfs,220);
  assert.equal(latest.fresh,true);
  assert.equal(read(flow(180,220)).fresh,true);
  assert.equal(read(flow(180.01,220)).fresh,false);
  assert.equal(assess({...latest,measured_at:time(-1)},null,now).key,'READING_UNAVAILABLE');
});
