import {writeFileSync} from 'node:fs'
import {stringify} from 'yaml'
import {z} from 'zod'
import * as c from './shared.js'
const json=(x:z.ZodType)=>{const {$schema:_,...data}=z.toJSONSchema(x);return data}
const obj={type:'object'},str={type:'string'},ref=(name:string)=>({$ref:'#/components/schemas/'+name})
const wrap=(data:object)=>({type:'object',required:['ok','request_id','requestId','data'],properties:{ok:{const:true},request_id:str,requestId:str,data}})
const media=(schema:object)=>({'application/json':{schema}})
const paths:Record<string,Record<string,unknown>>={}
const lists='sessions sessions/{id}/messages tasks tasks/{id}/approvals models integrations tools spaces spaces/{id}/schemas spaces/{id}/records spaces/{id}/views spaces/{id}/pending views/{id}/data facts/{id}/history'.split(' ')
const resources:Record<string,object>={tasks:ref('Task'),'tasks/{id}':ref('Task'),'spaces/{id}/pending':ref('Fact'),'facts/{id}/history':ref('Fact'),'facts/{id}/resolve':ref('Fact'),'spaces/{id}/schemas':ref('Schema'),'spaces/{id}/views':ref('View'),'views/{id}':ref('View')}
for(const [method,names] of Object.entries({
get:[...lists,'health','capabilities','auth/me','sessions/{id}','tasks/{id}','tasks/{id}/events','tools/{id}','spaces/{id}','views/{id}','files/{id}','files/{id}/content'],
post:[...Object.keys(c.inputs).filter(p=>!['sessions/{id}','schemas/{id}','views/{id}','tasks/{id}/drafts/{draftId}'].includes(p)),'auth/logout','tasks/{id}/cancel','files'],
patch:['sessions/{id}','schemas/{id}','views/{id}','tasks/{id}/drafts/{draftId}'],delete:['sessions/{id}','files/{id}']})){
for(const p of names){
const list=method==='get'&&lists.includes(p),sse=p.endsWith('/events'),submit=method==='post'&&(p==='tasks'||p.endsWith('/messages')||p.endsWith('/answer'))
const body=['post','patch'].includes(method)&&c.inputs[p]
const item=resources[p]??obj
const data=submit?ref('Accepted'):list?{type:'object',required:['items','next_cursor'],properties:{items:{type:'array',items:item},next_cursor:{type:['string','null']}}}:item
const content=sse?{'text/event-stream':{schema:str,'x-event-schema':ref('TaskEvent')}}:p.endsWith('/content')?{'application/octet-stream':{schema:{type:'string',format:'binary'}}}:media(wrap(data))
const route=paths['/'+p]??={}
route[method]={operationId:method+'_'+p.replaceAll(/[{}]/g,'').replaceAll('/','_'),security:['health','auth/login'].includes(p)?[]:[{session:[]}],
parameters:[...Array.from(p.matchAll(/\{(\w+)\}/g),m=>({name:m[1],in:'path',required:true,schema:json(c.id)})),...list?[{name:'limit',in:'query',schema:{type:'integer',minimum:1,maximum:100,default:50}},{name:'cursor',in:'query',schema:str}]:[],...sse?[{in:'header',name:'Last-Event-ID',schema:str}]:[],...method!=='get'?[{in:'header',name:'X-CampusTalk',required:true,schema:{const:'1',type:'string'}}]:[]],
requestBody:body?{required:true,content:media(json(body))}:p==='files'?{required:true,content:{'multipart/form-data':{schema:{type:'object',required:['file'],properties:{file:{type:'string',format:'binary'}}}}}}:undefined,
responses:{[submit?202:200]:{description:'Success',content},default:{description:'Error',content:media(ref('Error'))}}}
}}
const doc={openapi:'3.1.0',info:{title:'CampusTalk Gateway',version:'0.1.0'},servers:[{url:'/api/v1'}],paths,components:{securitySchemes:{session:{type:'apiKey',in:'cookie',name:'ct'}},schemas:{Task:json(c.task),Fact:json(c.fact),View:json(c.view.extend({id:c.id,revision:c.rev,schema_version:c.rev,space_id:c.id,actions:z.array(z.object({id:c.id,label:c.label,requires_approval:z.boolean()}))})),Schema:json(c.schema.extend({id:c.id,version:c.rev,space_id:c.id})),Accepted:json(c.accepted),TaskEvent:json(c.event),Artifact:json(c.artifact),Error:json(z.object({ok:z.literal(false),request_id:z.string(),requestId:z.string(),error:z.object({message:z.string(),code:z.string(),retryable:z.boolean()})}))}}}
for(const dir of ['../../contracts','../../packages/contracts'])writeFileSync(dir+'/openapi.yaml',stringify(doc,{aliasDuplicateObjects:false}))
