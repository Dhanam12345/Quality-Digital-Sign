export type Role='Super Admin'|'Admin'|'Printing Operator'|'Delivery Staff';
export type JobStatus='Job Entered'|'Assigned'|'Accepted'|'Processing'|'Finishing'|'Completed'|'Delivered';
export type Job={id:string;customer:string;product:string;size:string;qty:number;status:JobStatus;printer:string;due:string;date:string;extras:string;notes:string;operator:string;price:number};
export const customers=[
{name:'Sri Balaji Flex Print',phone:'9840011122',gst:'33AABCS1234F1Z5',type:'Regular',periodic:true,address:'Triplicane High Road, Chennai'},
{name:'Rani Arts',phone:'9884433221',gst:'',type:'One-time',periodic:false,address:'Pycrofts Road, Triplicane'},
{name:'Chennai Printers',phone:'9445678901',gst:'33AACCC5678G1Z2',type:'Regular',periodic:true,address:'Royapettah, Chennai'},
{name:'Vinayaga Prints',phone:'9791234567',gst:'',type:'One-time',periodic:false,address:'Ice House, Chennai'},
{name:'ABC Traders',phone:'9001234567',gst:'33AAECA2222H1Z8',type:'Regular',periodic:true,address:'Mount Road, Chennai'},
{name:'Marina Digital',phone:'9840781234',gst:'',type:'One-time',periodic:false,address:'Marina Beach Road, Chennai'},
{name:'Muthu Agencies',phone:'9884012345',gst:'33AABFM8899K1Z1',type:'Regular',periodic:false,address:'Peters Road, Chennai'},
{name:'Classic Signs',phone:'9940123456',gst:'',type:'One-time',periodic:false,address:'Triplicane, Chennai'},
{name:'New Star Graphics',phone:'9003123456',gst:'33AACFN1234A1Z4',type:'Regular',periodic:false,address:'Teynampet, Chennai'},
{name:'Sakthi Stores',phone:'9841010101',gst:'',type:'One-time',periodic:false,address:'Chepauk, Chennai'}
];
const statuses:JobStatus[]=['Job Entered','Assigned','Accepted','Processing','Finishing','Completed','Delivered'];
const names=customers.map(c=>c.name), products=['Flex','Banner','Vinyl','Signage','Sunboard','One-way Vision'];
export const initialJobs:Job[]=Array.from({length:25},(_,i)=>({id:`QDS-2026-${String(25-i).padStart(4,'0')}`,customer:names[i%10],product:products[i%6],size:['10x5 ft','8x4 ft','6x3 ft','5x3 ft','10x6 ft'][i%5],qty:[2,1,3,5,2][i%5],status:statuses[(i*3+1)%7],printer:['HP Latex 360','Epson SureColor','Mimaki JV100','Roland Versa'][i%4],due:`0${(i%8)+2}-12-2026`,date:`${String((i%28)+1).padStart(2,'0')}-11-2026`,extras:['Lamination','Eyelet + cutting','Sunboard mounting','None'][i%4],notes:'Customer requested neat finishing',operator:['Kumar','Ravi','Suresh','Mani'][i%4],price:5000+(i%7)*1800}));
export const printers=[{name:'HP Latex 360',operator:'Ravi',completed:42,avg:'1.8 hrs'},{name:'Epson SureColor',operator:'Kumar',completed:38,avg:'2.0 hrs'},{name:'Mimaki JV100',operator:'Suresh',completed:35,avg:'2.1 hrs'},{name:'Roland Versa',operator:'Mani',completed:32,avg:'2.4 hrs'}];
export const stockItems=[['Flex Roll (36")',12,'m',10],['Flex Roll (48")',3,'m',10],['Sunboard',20,'pcs',10],['Lamination Sheet',5,'pcs',10],['Solvent Ink',8,'L',5],['Eco Solvent Ink',4,'L',5],['Vinyl Roll',16,'m',8],['One-way Vision',7,'m',8],['Foam Board',14,'pcs',6],['PVC Board',9,'pcs',6],['Eyelets',450,'pcs',100],['Adhesive Tape',22,'rolls',10],['Cutting Blade',18,'pcs',5],['Transfer Tape',6,'m',8],['Backlit Flex',11,'m',8]].map((x,i)=>({id:i+1,name:x[0] as string,balance:x[1] as number,unit:x[2] as string,threshold:x[3] as number}));
export const invoices=Array.from({length:20},(_,i)=>({no:`${i%3===0?'NON-GST':'GST'}-2026-${String(20-i).padStart(3,'0')}`,date:`${String((i%27)+1).padStart(2,'0')}-11-2026`,customer:names[i%10],amount:9000+i*1250,status:i%5===0?'Unpaid':'Paid',gst:i%3!==0}));
export const tallyParties=['Sri Balaji Flex Print','Rani Arts','Chennai Printers','ABC Traders','Vinayaga Prints'];
