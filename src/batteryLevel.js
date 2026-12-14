export const RETURN_TO_CHARGE=20;
export const RESUME_DISPATCH=40;

export const batteryBands=[
 {max:RETURN_TO_CHARGE,color:'#ff736f'},
 {max:RESUME_DISPATCH,color:'#ffb25d'},
 {max:100,color:'#79d4a4'}
];

export function batteryColor(percent){
 return batteryBands.find(band=>percent<=band.max)?.color??batteryBands[2].color;
}
