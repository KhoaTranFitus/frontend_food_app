const Ajv = require('ajv');
const fs = require('node:fs');
const path = require('node:path');
const {readRoutePlan,showRoute} = require('../utils/routePlan');
const base = path.join(__dirname,'../contracts/v1');
const read = name => JSON.parse(fs.readFileSync(path.join(base, name+'.json'),'utf8'));
const route = read('route');

test.each(['favorites','route','request','error'])('contract %s',name=>{
  const validate = new Ajv().compile(read(name+'.schema'));
  if (!validate(read(name))) throw new Error(JSON.stringify(validate.errors));
});

test('the actual map reader and navigation consume the fixture',()=>{
  const nav={navigate:jest.fn()};
  showRoute(nav,route);
  expect(nav.navigate).toHaveBeenCalledWith('Map',{routePlan:route});
  const {markers,line}=readRoutePlan(nav.navigate.mock.calls[0][1].routePlan);
  expect(markers.map(m=>m.id)).toEqual(read('request').restaurant_ids);
  expect(markers.map(m=>m.id)).toEqual(read('favorites').favorites.map(m=>m.id));
  expect(route.route_coordinates).toHaveLength(5);
  expect(markers[0].latitude).toBe(route.route_coordinates[0].latitude);
  expect(line).toEqual([]);
  expect(readRoutePlan(route).status).toBe('unverified');
});
test('zero degrees is valid',()=>{
  const plan=read('route');
  plan.route[0].coordinates.lat=0;
  expect(readRoutePlan(plan).markers[0].latitude).toBe(0);
});
test.each([{route_coordinates:undefined},{route_coordinates:[{},{}]},
  {total_stops:12},{total_distance_km:-1},{route_coordinates:[{lat:95,lon:5},{}]}])('reject invalid map data %j',invalid=>{
    const nav={navigate:jest.fn()};
    expect(()=>showRoute(nav,{...route,...invalid})).toThrow();
    expect(nav.navigate).not.toHaveBeenCalled();
  });
