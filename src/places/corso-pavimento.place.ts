import * as THREE from 'three'
import type { Place } from '../places.ts'
import { pavimento } from '../corso/pavimento.ts'

export default {
  name: 'corso-pavimento',
  replace: [],
  build: (ground,_,mobile) => {
    const group=new THREE.Group()
    group.add(pavimento(ground,mobile))
    const y=ground(-280.4,-543)
    return { object:group, obstacles:[{ ring:[[-280.9,-543.5],[-279.9,-543.5],[-279.9,-542.5],[-280.9,-542.5]], top:y+.1, tread:true }] }
  }
} satisfies Place
