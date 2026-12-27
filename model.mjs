import {createHash} from 'node:crypto'
import {mkdir,readFile,copyFile} from 'node:fs/promises'
import {existsSync} from 'node:fs'
await mkdir('public',{recursive:true})
await copyFile('NOTICE.txt','public/NOTICE.txt')
const groups=[
  [['yolox_nano.onnx'],'c789161ed43c8269fcd4e67c67eeeb4e80c622da2eb296a20bc6007bd18a0b7d'],
  [Array.from({length:8},(_,i)=>'everyday-'+i+'.bin'),'88efc8080e992f8a600c069f2cf5a33b5012dff048c1fe1991e94cdb4e3127c5']
]
for(const [names,expected] of groups){
  const h=createHash('sha256')
  for(const name of names){
    const dest='public/'+name
    if(!existsSync(dest))await copyFile('site/'+name,dest)
    h.update(await readFile(dest))
  }
  if(h.digest('hex')!==expected)throw Error('Model verification failed. Restore assets from the release ZIP.')
}
