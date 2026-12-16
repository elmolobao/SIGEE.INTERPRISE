"""Extrai metadados de apresentação e opções a partir do frontend original. Python 3.10+."""
import argparse, hashlib, html, json, re
from pathlib import Path
cli=argparse.ArgumentParser()
cli.add_argument('--raiz',type=Path,default=Path(__file__).resolve().parents[1])
cli.add_argument('--atualizar',action='store_true')
args=cli.parse_args()
base=args.raiz/'frontend'
def read(path):
    return (base/path).read_text(encoding='utf-8')
def require(cond,msg):
    if not cond: raise SystemExit('Revisar a origem do SIGEE — '+msg)
def find(regex,s):
    match=re.search(regex,s,re.S)
    require(match,regex)
    return match.group(1)
def clean(s):
    return html.unescape(s).strip()
def opts(s):
    return {k:clean(v) for k,v in re.findall(r'<option value="([^"]+)"[^>]*>([^<]+)</option>',s)}
def array(body):
    return re.findall(r"'([A-Z0-9_]+)'",body)
def mapping(body):
    return dict(re.findall(r"([A-Z0-9_]+):'([^']+)'",body))
def named(label,source):
    return clean(find(r'<label[^>]*>([^<]*)<(?:textarea|input|select) [^>]*name="'+label+'"',source))
index=read('index.html')
leg=read('js/legalizacao/legalizacao.js')
ls=read('js/legalizacao/legalizacao.service.js')
ext=read('js/extintas/extintas-descredenciamento.js')
es=read('js/extintas/extintas-descredenciamento.service.js')
for filename in ['legalizacao/legalizacao','extintas/extintas-descredenciamento']:
    for suffix in ('.js','.service.js'):
        require('src="js/'+filename+suffix in index,'entrada ativa '+filename+suffix)
ori=find(r'<form id="leg-form-inspecao-irregularidade"(.*?)</form>',index)
irregular=[[k,clean(v)] for k,v in re.findall(r'name="irregularidades" value="([^"]+)"><span>([^<]+)',ori)]
days=re.findall(r'<option>(\d+)</option>',find('id="leg-irr-prazo-dias"(.*?)</select>',ori))
require(irregular and days and all(int(n)>0 for n in days),'irregularidades e prazos')
labels=mapping(find(r'function resultadoInspecaoLabel.*?\(\{(.*?)\}',leg))
fiscal=mapping(find(r'function statusChecklistLabel.*?\(\{(.*?)\}',leg))
def allowed(fn,key):
    return array(find(r'function '+fn+r'\(.*?if\(!\[([^\]]+)\]\.includes\('+key+r'\)',ls))
def choices(fn,key,text):
    keys=allowed(fn,key)
    require(keys and set(keys)<=set(text),fn)
    return [[k,text[k]] for k in keys]
reg=choices('atualizarItemInspecao','resultado',labels)
fis=choices('atualizarChecklistIrregularidade','status',fiscal)
con=choices('concluirInspecao','rg',labels)
for selector,items in [('data-inspecao-resultado',reg),('data-resultado-global',con)]:
    require(array(find(r'<select '+selector+r'>.*?\[([^\]]+)\]\.map',leg))==[k for k,_ in items],selector)
inv=ext.split('async function abrir(id)',1)[1]
pack=opts(find('id="eo-tipo">(.*?)</select>',inv))
cond=dict(re.findall(r'value="([A-Z_]+)">([^<]+)</option>',find('select data-cond>(.*?)</select>',inv)))
require(set(cond)==set(array(find(r'function salvarItem\(.*?!\[([^\]]+)\]',es))),'condições divergentes')
require(dict(re.findall(r"\['(\w+)','([^']+)'\]",find('const tipos=(.*?);',inv)))==pack,'acondicionamentos divergentes')
codes=re.findall(r"\['(\w+)',",find(r'function garantirItens\(.*?const defs=(.*?);',es))
require(codes and pack,'itens oficiais')
diag=[]
for n,label,content in re.findall(r'<label class="full">((\d+)\. [^<]+)<select id="ex-diag-\d">(.*?)</select>',inv):
    number=int(label)
    require(number==len(diag)+1 and f'id="ex-diag-{number}"' in inv,'ordem do diagnóstico')
    trigger,description=re.search(r'id="ex-diag-'+label+r"""-desc-wrap"[^>]*?==='([A-Z]+)'[^>]*>([^<]+)<textarea""",inv).groups()
    options=opts(content)
    require(trigger in options and options,'respostas do diagnóstico')
    diag.append(dict(pergunta=clean(n),opcoes=list(options.items()),detalhar=trigger,detalhe=clean(description).rstrip(' *')))
require(len(diag)==6,'mudança estrutural no diagnóstico ou no termo')
sus=ext.split('async function registrarInspecao(id)',1)[1].split('await atualizarContadoresControle()',1)[0]
bindings={ident:key for key,ident in re.findall(r"(\w+):(?:b\('|m\.querySelector\(')#(ei-[\w-]+)'",sus)}
bindings.update({'ei-acervo':'acervo_localizado','ei-recuperado':'acervo_recuperado'})
visit=[]
for name,ident,body in re.findall(r'<label[^>]*>([^<]+)<select id="(ei-[\w-]+)">(.*?)</select>',sus):
    options=opts(body)
    require(set(options)=={'true','false'} and ident in bindings,ident)
    visit.append([bindings[ident],clean(name),[['SIM' if k=='true' else 'NAO',v] for k,v in options.items()]])
require(len(visit)==5 and 'if(rec&&!loc)' in sus,'campos ou regra de recuperação do acervo')
contact={bindings[i]:clean(v).rstrip(' *') for v,i in re.findall(r'<label[^>]*>([^<]*)<(?:input|textarea) id="(ei-[\w-]+)"',sus) if i in bindings}
require(len(contact)==8,'campos da visita')
names={k:named(k,ori) for k in ['cod_inep','data_visita','prazo_dias','prazo_regularizacao','ciente_nome','ciente_funcao','declaracao_ciencia','acordo_firmado']}
meta=dict(REG=reg,FIS=fis,conclusoes=con,irregularidades=irregular,prazos=days,orientacao=names,visita=visit,contato=contact,documentos=codes,condicoes=list(cond.items()),embalagens=list(pack.items()),diagnostico=diag)
body=json.dumps(meta,ensure_ascii=False,separators=(',',':'))
require('$origem$' not in body and '$fn$' not in body and '$$' not in body,'delimitadores')
file=Path(__file__).resolve().parents[1]/'sql/OCF-REV-01.sql'
text=file.read_text(encoding='utf-8')
old=find(r'\$origem\$(.*?)\$origem\$',text)
if old!=body:
    require(args.atualizar,'definições alteradas. Gere o SQL com --atualizar e homologue antes da implantação')
    file.write_text(text.replace('$origem$'+old+'$origem$','$origem$'+body+'$origem$'),encoding='utf-8')
print('Origem conferida',hashlib.sha256(body.encode()).hexdigest(),len(body))
