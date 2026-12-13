import {execFileSync} from 'node:child_process';
import {createLocalOllamaProbe,normalizedOpenModelDigest,openWeightProbeSource,qualifyOpenModel} from '../src/open-weight-models.mjs';
const id=process.argv[2];
const digest=normalizedOpenModelDigest(process.env.BADP_OPEN_MODEL_DIGEST);
const git=args=>execFileSync('git',args,{encoding:'utf8',timeout:5000,maxBuffer:500000});
try {
 const revision=git(['rev-parse','HEAD']).trim();
 const infer=createLocalOllamaProbe({id,expectedDigest:digest});
 const report=await qualifyOpenModel({id,revision,source:openWeightProbeSource,infer});
 console.log(JSON.stringify({...report,digest,fixture:true,backend:'ollama-loopback'}));
}catch(error){
 const code=typeof error?.message==='string'&&/^[a-z_]{1,100}$/.test(error.message)?error.message:'open_model_probe_failed';
 console.error(code);process.exitCode=1;
}
