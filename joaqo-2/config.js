// Shared by navigation and the spatial contact section.
export const links = {instagram:'https://www.instagram.com/oqaoj/',x:'https://x.com/oqaoj6',email:'joacooomansi@gmail.com'};

export const previewSettings={maxActive:3};
export const proximitySettings={fadeStart:460,invisibleAt:90};
// The actual supplied footage. Keep it separate from portfolio project data.
export const aboutCharacterOriginal='../3D%20Character.mp4';
export const aboutCharacterVideo='./assets/about/character-alpha-packed.mp4';
export const aboutCharacterPackedAlpha=true;
// Exact user-selected source intervals, in seconds; never calculated from D.
export const previewRanges={
  0:[[0,4],[5,8],[9,12]],
  1:[[5,20],[50,65],[80,95]],
  2:[[10,25],[60,75],[110,125]],
  3:[[0,7],[8,15],[16,23]],
  4:[[0,7],[8,15],[16,23]],
  5:[[0,10],[11,21],[22,32]],
  6:[[0,15],[574,590],[1215,1230]],
  7:[[0,10],[11,21],[22,32]]
};
// Titles are editable here; filenames themselves and preview assets stay intact.
const filenameTitle=file=>file.replace(/\.[^.]+$/,'').replace(/_/g,' ');
// Optional per-project {en,es} overrides for future manual title edits.
export const projectTitleOverrides={};
export const youtubeIds={
  0:'hZGYKppzLzc',
  1:'Bn5rHDWR5SY',
  2:'Qg3VA8HN9fs',
  3:'MIPe4W-BFws',
  4:'iPv1a3-3e6A',
  5:'hTDLwPA0ImI',
  6:'ZWXrm9DyXew',
  7:'7iKXC5Z9y90'
};
const videoFiles=[
  {id:0,file:'Creativity in Education - Zachary Ordonez.mp4'},
  {id:1,file:'Haiti Non-Profit - World Food Programme.mp4'},
  {id:2,file:'Horror Chase Spec Film - SonnyBoo.mp4'},
  {id:3,file:'Joey Calveiro Teaser Trailer - SharkCast.mp4'},
  {id:4,file:'JORDAN is BORING to watch - SharkCast.mp4'},
  {id:5,file:'LaMelo CANNOT pass - SharkCast.mp4'},
  {id:6,file:'WE DA BEST FISHERS - LavyDere.mp4'},
  {id:7,file:"Why can't GIANNIS shoot - SharkCast.mp4"}
];
// Native metadata read from each supplied MP4, not inferred from thumbnails.
const metadata=[
  {width:606,height:1080,duration:17.368526},
  {width:1920,height:1080,duration:118.326542},
  {width:1920,height:1012,duration:150.349206},
  {width:1080,height:1920,duration:26.693333},
  {width:1080,height:1920,duration:26.609917},
  {width:1080,height:1920,duration:34.743042},
  {width:1280,height:720,duration:1681.380136},
  {width:1080,height:1920,duration:32.208333}
];
export const projectContent=Object.fromEntries(videoFiles.map(({file,id})=>[id,{
  id,native:metadata[id],aspectRatio:metadata[id].width/metadata[id].height,
  title:{en:filenameTitle(file),es:filenameTitle(file),...projectTitleOverrides[id]},description:{en:'',es:''},year:null,category:null,
  previews:previewRanges[id].map(([start,end],index)=>{
    const role=['beginning','middle','ending'][index];
    // Approved review-v2 copies; original clips remain in assets/projects as backups.
    return {role,start,end,poster:`./assets/projects/project-${id}-${role}.jpg`,src:`./optimized-previews/review-v2/project-${id}-${role}.mp4`};
  }),
  poster:`./assets/projects/project-${id}-beginning.jpg`,
  youtubeId:youtubeIds[id],sourceFile:file
}]));
// Keep project identities, assets and clip ranges intact; only assign their
// groups to earlier/later journey slots. Stable ordering within each section.
export const galleryProjects=Object.values(projectContent).filter(p=>p.youtubeId)
  .sort((a,b)=>Number(b.aspectRatio>=1)-Number(a.aspectRatio>=1));
export const copy = {
  en:{about:'ABOUT',back:'BACK',projectTitle:'Project title pending',projectDescription:'',
    biography:['Video Editor. Wired for storytelling.','Driven by sound, motion, and the endless possibilities of the digital world.','Cinema, video games, and documentaries form the foundation of his creative programming.'],
    contact:'CONTACT',contactNav:'CONTACT',email:links.email,instagram:'INSTAGRAM',x:'X',
    videoError:'Playback unavailable here. Open this project on YouTube.',watchYouTube:'WATCH ON YOUTUBE',
    canvas:'Floating project gallery. Scroll or drag to explore. Arrow keys move; Enter opens the nearest image; Escape returns.',
    unavailable:'Link not configured',fallback:'This experience requires WebGL. Please enable hardware acceleration.',
    atAbout:'About. Scroll to approach the biography.',atContact:'Contact links. Continue forward to return to the gallery.'},
  es:{about:'ACERCA',back:'VOLVER',projectTitle:'Título del proyecto pendiente',projectDescription:'',
    biography:['Editor de video. Programado para contar historias.','Impulsado por el sonido, el movimiento y las infinitas posibilidades del mundo digital.','El cine, los videojuegos y los documentales forman la base de su programación creativa.'],
    contact:'CONTACTO',contactNav:'CONTACTO',email:links.email,instagram:'INSTAGRAM',x:'X',
    videoError:'Reproducción no disponible aquí. Abre este proyecto en YouTube.',watchYouTube:'VER EN YOUTUBE',
    canvas:'Galería de proyectos flotantes. Desplázate o arrastra para explorar. Las flechas mueven; Intro abre la imagen más cercana; Escape vuelve.',
    unavailable:'Enlace sin configurar',fallback:'Esta experiencia requiere WebGL. Activa la aceleración de hardware.',
    atAbout:'Acerca. Desplázate para acercar la biografía.',atContact:'Contacto. Sigue adelante para volver a la galer\u00eda.'}
};
