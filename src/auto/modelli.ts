/**
 * The generic bodies of Italian traffic. Lengths, widths, heights, wheelbases, track and tyre sizes are those printed in the
 * manufacturers' data sheets of the cars they stand for (Fiat Panda, Volkswagen Golf, Peugeot 2008, Fiat Tipo station wagon,
 * Citroën Berlingo); the lines (hood, windscreen, roof, tailgate) are read on side views at the same scale. No brand shapes or logos.
 * Longitudinal values are measured in metres from the nose.
 */
export type Spec={
  name:string
  L:number, W:number, H:number
  wheelbase:number, front:number
  /** Tyre radius, tyre width, and the distance between the middles of the two tyres of an axle. */
  r:number, tyre:number, track:number
  /** Height of the underbody and of the beltline, and the width of the roof against that of the shoulders. */
  floor:number, belt:number, roof:number
  /** The side view of the top of the body: nose, hood, base of the windscreen, roof, rear window, tail. */
  line:[number,number][]
  radii:number[]
  /** Length of the rounded corner of the plan at the nose and at the tail. */
  nose:number, tail:number
  windows:[number,number][]
  /** Gaps between the doors. */
  gaps:number[]
  handles:number[]
  mirror:number
  cladding:boolean
  /** Rear lamps: lowest and highest point. */
  lamp:[number,number]
  /** Rear lamps: nearest and farthest from the middle. */
  tailZ:[number,number]
  /** Grille, lower intake and the dark insert of the rear bumper, each as half width, height and height of its middle. */
  grille:[number,number,number]
  intake:[number,number,number]
  diffuser:[number,number,number]
  /** Where the wheels are seen from the side: spokes. */
  spokes:number
  /** Share of the traffic. */
  share:number
}

export const specs:Spec[]=[
  {
    name:'utilitaria',L:3.65,W:1.66,H:1.55,wheelbase:2.30,front:.725,r:.30,tyre:.175,track:1.42,floor:.19,belt:.94,roof:.80,
    line:[[0,.70],[.22,.78],[.95,.94],[1.62,1.50],[2.30,1.55],[3.20,1.51],[3.57,1.00],[3.65,.96]],
    radii:[0,.28,.22,.34,3,.40,.06,0],nose:.32,tail:.30,
    windows:[[1.30,2.13],[2.26,3.12]],gaps:[1.16,2.19,2.76],handles:[1.95,2.58],mirror:1.18,cladding:false,lamp:[.66,.90],tailZ:[.56,.80],grille:[.21,.07,.60],intake:[.40,.07,.30],diffuser:[.30,.045,.33],spokes:5,share:.34
  },
  {
    name:'compatta',L:4.30,W:1.80,H:1.46,wheelbase:2.62,front:.86,r:.316,tyre:.205,track:1.55,floor:.19,belt:.98,roof:.78,
    line:[[0,.72],[.25,.80],[1.18,.97],[2.05,1.40],[2.75,1.455],[3.62,1.41],[4.18,.98],[4.30,.94]],
    radii:[0,.30,.26,.36,3.5,.48,.06,0],nose:.38,tail:.36,
    windows:[[1.52,2.31],[2.43,3.22]],gaps:[1.26,2.37,3.04],handles:[2.15,2.92],mirror:1.34,cladding:false,lamp:[.68,.88],tailZ:[.40,.80],grille:[.35,.07,.62],intake:[.55,.085,.29],diffuser:[.46,.05,.35],spokes:5,share:.26
  },
  {
    name:'crossover',L:4.30,W:1.82,H:1.60,wheelbase:2.605,front:.84,r:.33,tyre:.215,track:1.55,floor:.215,belt:1.07,roof:.80,
    line:[[0,.80],[.25,.92],[1.15,1.07],[1.95,1.52],[2.60,1.60],[3.70,1.52],[4.18,1.10],[4.30,1.05]],
    radii:[0,.30,.24,.34,3.5,.42,.06,0],nose:.38,tail:.34,
    windows:[[1.46,2.27],[2.39,3.22]],gaps:[1.26,2.33,3.04],handles:[2.11,2.92],mirror:1.30,cladding:true,lamp:[.80,.98],tailZ:[.48,.80],grille:[.31,.12,.74],intake:[.46,.075,.38],diffuser:[.40,.06,.36],spokes:5,share:.17
  },
  {
    name:'familiare',L:4.57,W:1.80,H:1.49,wheelbase:2.64,front:.88,r:.316,tyre:.195,track:1.54,floor:.19,belt:.98,roof:.78,
    line:[[0,.72],[.25,.80],[1.25,.97],[2.10,1.42],[2.80,1.48],[4.32,1.455],[4.52,1.05],[4.57,1.02]],
    radii:[0,.30,.26,.36,4,.40,.05,0],nose:.38,tail:.34,
    windows:[[1.50,2.35],[2.47,3.40],[3.52,4.20]],gaps:[1.30,2.41,3.46],handles:[2.18,3.14],mirror:1.36,cladding:false,lamp:[.76,.94],tailZ:[.52,.80],grille:[.38,.065,.62],intake:[.52,.075,.28],diffuser:[.36,.045,.32],spokes:5,share:.12
  },
  {
    name:'furgoncino',L:4.40,W:1.85,H:1.84,wheelbase:2.75,front:.82,r:.33,tyre:.205,track:1.56,floor:.19,belt:1.08,roof:.88,
    line:[[0,.86],[.20,.98],[1.00,1.08],[1.55,1.70],[2.10,1.82],[4.22,1.80],[4.37,1.20],[4.40,1.12]],
    radii:[0,.26,.20,.30,4,.34,.06,0],nose:.30,tail:.26,
    windows:[[1.28,2.10],[2.22,3.00]],gaps:[1.22,2.16,3.18],handles:[1.90,2.88],mirror:1.14,cladding:false,lamp:[.80,1.04],tailZ:[.66,.86],grille:[.20,.055,.62],intake:[.38,.07,.28],diffuser:[.33,.07,.36],spokes:5,share:.11
  }
]
