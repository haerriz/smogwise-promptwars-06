export const cities = {
  Delhi:[28.6139,77.2090], Bengaluru:[12.9716,77.5946], Coimbatore:[11.0168,76.9558],
  Chennai:[13.0827,80.2707], Mumbai:[19.0760,72.8777], Kolkata:[22.5726,88.3639],
  Lucknow:[26.8467,80.9462], Hyderabad:[17.3850,78.4867], Pune:[18.5204,73.8567]
};
const scales = {
  us:[[50,'Good'],[100,'Moderate'],[150,'Unhealthy for sensitive groups'],[200,'Unhealthy'],[300,'Very unhealthy'],[Infinity,'Hazardous']],
  india:[[50,'Good'],[100,'Satisfactory'],[200,'Moderate'],[300,'Poor'],[400,'Very poor'],[500,'Severe']]
};
export function classify(value, scale) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || !Object.hasOwn(scales,scale) || (scale==='india' && value>500)) throw Error('Enter a whole AQI value on the selected scale.');
  const i=scales[scale].findIndex(([max])=>value<=max);
  return {label:scales[scale][i][1], level:i};
}
const C=(id,group,title,body)=>({id,group,title,body});
export function buildPlan({aqi,scale,sensitive,filter,commute,km,days}) {
  const band=classify(aqi,scale);
  const cautious=band.level>=3 || (sensitive && band.level>=2);
  const actions=[
    cautious? C('shorten','OUTSIDE','Keep strenuous activity indoors','Move hard exercise and long outdoor play indoors where the air is cleaner. Check local guidance before resuming.') :
    C('recheck','OUTSIDE','Recheck before longer outdoor activity','Conditions can change. Check your local monitor before longer activities and follow any local advisory.'),
    filter?C('filter','AT HOME','Make one room your cleaner-air space','Run your appropriately sized particle air cleaner as directed. Avoid cleaners that intentionally create ozone.') :
    C('sources','AT HOME','Cut indoor smoke at the source','Avoid smoking, incense and candles indoors. If outdoor air is poor, keep windows closed when safe and comfortable; ventilate when conditions improve.'),
    commute==='car'?C('combine','ON THE MOVE','Combine errands into one trip','Replace a feasible solo car trip with a combined trip, public transport, or a shared ride. Avoid adding a long walk on poor-air days.') :
    C('idle','ON THE MOVE','Avoid unnecessary idling','If waiting in a vehicle and it is safe to do so, switch off the engine. Keep your usual lower-emission travel option if it remains practical.'),
    C('official','CHECK FIRST','Use a local monitor for decisions','Check local public guidance and the nearest monitoring station, especially when a map estimate and conditions on your street differ.')
  ];
  if (typeof km!=='number' || typeof days!=='number' || !Number.isFinite(km) || km<0 || km>300 || !Number.isInteger(days) || days<0 || days>7) throw Error('Use a distance from 0–300 km and 0–7 replacement days.');
  return {band,cautious,actions,impact:commute==='car'?Math.round(km*2*days*10)/10:0};
}
export function checkedOrder(ids, allowed) {
  return Array.isArray(ids) && ids.length===allowed.length && new Set(ids).size===allowed.length && ids.every(id=>allowed.includes(id)) ? ids : null;
}
