import {build} from 'esbuild'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {copyFileSync,readFileSync,writeFileSync,existsSync,mkdirSync,mkdtempSync,readdirSync,renameSync,rmSync,realpathSync} from 'node:fs'
import {dirname,join,resolve} from 'node:path'
import {appIcon} from './icon.js'

if(process.platform!=='win32'||process.arch!=='x64')throw Error('Windows x64 is required to package the native launcher.')
const ver=JSON.parse(readFileSync('package.json')).version
if(!/^\d+\.\d+\.\d+$/.test(ver))throw Error('Expected a three-part release version.')
const archive='EmberBastion-'+ver+'-win-x64.zip'
const assets=readdirSync('public')
const files=[...assets,'title.woff2','notices.txt','main.js']
for(const name of files){
  const dist=join('dist',name)
  if(!existsSync(dist)||assets.includes(name)&&!readFileSync(dist).equals(readFileSync(join('public',name)))){
    throw Error('Missing or outdated '+dist+'. Run npm run build before packaging.')
  }
}
const packages=resolve('packages')
mkdirSync(packages,{recursive:true})
const license=join(packages,'node-'+process.version+'-LICENSE.txt')
if(!existsSync(license)){
  const response=await fetch('https://raw.githubusercontent.com/nodejs/node/'+process.version+'/LICENSE',{signal:AbortSignal.timeout(30000)})
  if(!response.ok)throw Error('Could not get license for the bundled Node.js runtime.')
  const data=await response.text()
  if(!data.includes('Node.js is licensed'))throw Error('Unexpected license data')
  writeFileSync(license,data)
}
if(!readFileSync(license,'utf8').includes('Node.js is licensed'))throw Error('Invalid cached runtime license.')

// Always stage a clean package. Never copy from, clean or replace a played directory.
const stage=mkdtempSync(join(packages,'.pack-'))
try{
  const root=join(stage,'game')
  const runtime=join(root,'runtime')
  mkdirSync(runtime,{recursive:true})
  mkdirSync(join(root,'dist'))
  copyFileSync(license,join(runtime,'node-LICENSE.txt'))
  copyFileSync(process.execPath,join(runtime,'node.exe'))
  await build({
    entryPoints:['server/start.js'],outfile:join(runtime,'game.mjs'),platform:'node',target:'node22',bundle:true,
    format:'esm',banner:{js:"import {createRequire as makeRequire} from 'node:module'; const require=makeRequire(import.meta.url);"}
  })
  for(const name of files)copyFileSync(join('dist',name),join(root,'dist',name))
  const exe='余烬防线.exe'
  const icon=join(stage,'mark.ico')
  const version=join(stage,'version.cs')
  appIcon(icon)
  writeFileSync(version,'[assembly: System.Reflection.AssemblyVersion("'+ver+'.0")]\n')
  const compiler=join(process.env.WINDIR,'Microsoft.NET','Framework64','v4.0.30319','csc.exe')
  execFileSync(compiler,[
    '/nologo','/target:winexe','/platform:x64','/optimize+','/codepage:65001','/r:System.Windows.Forms.dll',
    '/r:System.Drawing.dll','/win32icon:'+icon,'/out:'+join(root,exe),resolve('launcher','Launcher.cs'),version
  ],{stdio:'inherit'})
  writeFileSync(join(root,'Start.cmd'),'@echo off\r\nchcp 65001 >nul\r\npushd "%~dp0" || exit /b 1\r\n"runtime\\node.exe" "runtime\\game.mjs" --open\r\nif errorlevel 1 pause\r\npopd\r\n')
  writeFileSync(join(root,'先读我.txt'),'\uFEFF'+readFileSync('docs/play.txt','utf8').replace(/\r?\n/g,'\r\n'))
  const zip=join(stage,archive)
  // Without an explicit ZIP charset, Windows tar can emit the local ANSI code page.
  execFileSync('tar.exe',['-a','-c','--options','zip:hdrcharset=UTF-8','-f',zip,'-C',root,exe,'Start.cmd','先读我.txt','dist','runtime'])
  const hash=createHash('sha256').update(readFileSync(zip)).digest('hex')
  writeFileSync(zip+'.sha256',hash+'  '+archive+'\n')
  const target=join(packages,archive)
  renameSync(zip,target)
  renameSync(zip+'.sha256',target+'.sha256')
  console.log(target+'\nSHA256 '+hash)
}finally{
  if(dirname(realpathSync(stage))===realpathSync(packages))rmSync(stage,{recursive:true,force:true,maxRetries:3})
}
