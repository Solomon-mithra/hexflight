import {TextureLoader} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {embeddedModel} from '../asset.mjs'

// Let the browser evict decoded pixels after GPU upload. An ImageBitmap
// would pin the rider and dragon decodes for the entire race. Image elements
// retain the original compressed data so WebGL can also restore the textures.
export function loadModel(path,data){
 const loader=new GLTFLoader()
 loader.register(parser=>{
  parser.textureLoader=new TextureLoader(parser.options.manager)
  return {name:'FlightTextures'}
 })
 return data?loader.parseAsync(embeddedModel(data),''):loader.loadAsync(path)
}
