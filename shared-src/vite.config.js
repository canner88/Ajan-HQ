import {resolve} from 'node:path';
export default {base:'/shared-office/',build:{outDir:'../shared-ui',emptyOutDir:false,rollupOptions:{input:{office:resolve('index.html'),characterLab:resolve('character-lab.html')}}}};
