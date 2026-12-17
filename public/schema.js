import {copy} from './copy.js'
export const domains = [
 ['Technology & Computing','Build software, train a model or wire up a robot. Work with a squad on hackathons, coding contests and robotics challenges.','M8 6l-6 6 6 6M16 6l6 6-6 6M14 3l-4 18'],
 ['Innovation & Research','Turn a question into a testable prototype. Present a paper, demonstrate a working model or join a design sprint.','M9 3h6M10 3v7l-7 10h18l-7-10V3M7 15h10'],
 ['Startups & Entrepreneurship','Interview potential customers, test a product idea and pitch a venture at startup competitions and incubation challenges.','M4 17l3-4 4 4-4 3zM7 13Q11 3 21 3Q21 13 11 17M12 10l2 2M4 12V7l7-1M12 20h5l1-7'],
 ['Business & Management','Analyse markets, model costs and present a strategy in finance, operations, marketing and consulting cases.','M3 20V10h4v10zM10 20V4h4v16zM17 20V7h4v13z'],
 ['Design & Creativity','Design an interface, tell a visual story or create a campaign for product, photography and media challenges.','M3 3l13 4 3 9-3 3-9-3zM3 3l8 8M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M15 20l5-5 2 2-5 5z'],
 ['Communication & Leadership','Develop an argument, speak for a delegation or guide a team through debates, quizzes and negotiation exercises.','M3 4h18v13H9l-6 4zM7 9h10M7 13h6'],
 ['Cultural & Sports','Rehearse, practise and compete in performing arts, literature, gaming or sports, subject to each event’s rules.','M7 3h10v6q0 6-5 6T7 9zM7 5H3q0 7 5 7M17 5h4q0 7-5 7M12 15v5M7 21h10'],
 ['Community & Professional Platforms','Share work and build professional connections at conferences, workshops, youth forums and industry gatherings.','M10 8a3 3 0 1 1-6 0 3 3 0 1 1 6 0M1 20q0-6 6-6t6 6M20 8a3 3 0 1 1-6 0 3 3 0 1 1 6 0M15 14q8-1 8 6']
]
export const names=domains.map(d=>d[0]), modes=['Online','In person','Hybrid'], states=['Open','Closing Soon','Closed','Ongoing','Archived'], reviews=['Received','Under Review','Shortlisted','Selected','Not Selected']
const personal={'Photo URL':'photo','Portfolio URL':'url',WhatsApp:'phone',Awards:0,'Profile consent':'check'}
export const profileFields={Name:1,Bio:'area',...personal}
export function syncDomains(items){
 const list=items.filter(x=>x.kind==='Domains')
 if(list.length)names.splice(0,names.length,...list.map(x=>x.data.Name))
}
export const schemas={
 Members:{Name:1,Role:1,Domain:names,Bio:'area',...personal,Stars:'stars',Sample:'check'},
 Opportunities:{Title:1,Domain:names,Organiser:1,'Official source':'url',Format:modes,Location:1,Eligibility:1,Fee:1,Opens:'date',Deadline:'date','Event date':'date',Status:states,Description:'area',Featured:'check',Sample:'check'},
 News:{Title:1,Date:'date',Author:1,Body:'area',Link:'url'},
 Projects:{Title:1,Domain:names,Description:'area','Image URL':'url',Link:'url','Media approved':'check'},
 Achievements:{Title:1,Event:1,Date:'date',Category:1,Result:1,Evidence:'url',Verified:'check'},
 Participation:{Event:1,Squad:1,'Member IDs':0,Roles:0,Status:1,Result:0,Evidence:'url',Recap:'area'},
 Domains:{Name:1,Description:'area'},
 Settings:{Email:0,'Privacy contact':0,'Social URL':'url','Apply by':0,'Applications open':'check','Show sample cards':'check','Retention policy':0}
}
for(const [page,defaults] of Object.entries(copy)){
 schemas['Page '+page]=Object.fromEntries(Object.keys(defaults).map(k=>[k,['Headings','Sections','Home'].includes(page)?1:'area']))
}
export const forms={
 Applications:{'Full name':1,Email:'email',Phone:0,'City / Country':0,Institution:0,Domain:names,'Additional interests':0,'Skills and experience':'area',Motivation:'area','Portfolio URL':'url',Availability:1,Format:modes,Opportunity:0,'I meet the applicable eligibility requirements and agree to the code of conduct.':'yes'},
 Enquiries:{'Full name':1,Email:'email',Subject:1,Message:'area'}
}
for(const f of Object.values(forms)) f['I consent to LerenGO processing these details to review and respond to my submission.']='yes'
export function validate(fields,data){
 for(const [k,t] of Object.entries(fields)){
 const v=data[k]
 if(t==='photo'&&v){
  if(typeof v!=='string'||v.length>240000)return 'Choose a smaller photo.'
  if(v.startsWith('https://')&&v.length<=400){
   try{const url=new URL(v);if(!url.username&&!url.password)continue}catch{return 'Invalid photo address.'}
  }
  if(!/^data:image\/webp;base64,UklGR[A-Za-z0-9+/]+={0,2}$/.test(v))return 'Choose a valid photo.'
  continue
 }
 if(t==='stars'&&v&&!/^[1-5]$/.test(v))return 'Choose 1 to 5 stars.'
 if(t==='phone'&&v&&!/^\+?[1-9]\d{6,14}$/.test(v.replace(/[ ()-]/g,'')))return 'Enter your WhatsApp number with country code, for example +91 98765 43210.'
 if(t==='check'||t==='yes'){if(t==='yes'&&v!==true)return 'Please confirm both consent and eligibility where required.';continue}
 if(typeof v!=='string'||v.length>(['area','notes'].includes(t)?5000:400))return 'Check '+k+' and its length.'
 if((t===1||t==='area'||t==='email'||t==='date')&&!v.trim())return k+' is required.'
 if(Array.isArray(t)&&!t.includes(v))return 'Choose a valid '+k
 if(t==='email'&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v))return 'Check your email.'
 if(t==='date'&&(!/^\d{4}-\d\d-\d\d$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v))return 'Check '+k
 if(t==='url'&&v){try{const u=new URL(v);if(u.protocol!=='https:'||u.username||u.password)throw Error()}catch{return 'Use a full HTTPS address for '+k}}
 }
 if(fields===schemas.Opportunities&&(data.Opens>data.Deadline||data.Deadline>data['Event date']))return 'Check the opening, deadline and event dates.'
 if(fields===schemas.Settings&&data.Email&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(data.Email))return 'Check the contact email.'
}

