const fs = require('fs');
const path = require('path');

const getAllFiles = (dir, ext) => {
  let results = [];
  const list = fs.readdirSync(dir);
  list.forEach(file => {
    file = path.join(dir, file);
    const stat = fs.statSync(file);
    if (stat && stat.isDirectory()) {
      results = results.concat(getAllFiles(file, ext));
    } else {
      if (file.endsWith(ext)) results.push(file);
    }
  });
  return results;
};

const components = getAllFiles('components', '.tsx');
const allTextFiles = [...getAllFiles('components', '.tsx'), ...getAllFiles('services', '.ts'), 'App.tsx', 'main.tsx'];

const neverImported = [];

components.forEach(comp => {
  const compName = path.basename(comp, '.tsx');
  let isImported = false;
  
  if (compName === 'main' || compName === 'App') {
    isImported = true;
  } else {
    for (const file of allTextFiles) {
      if (file === comp) continue;
      const content = fs.readFileSync(file, 'utf8');
      if (content.includes(`/${compName}'`) || content.includes(`/${compName}"`) || content.includes(`<${compName}`)) {
        isImported = true;
        break;
      }
    }
  }
  
  if (!isImported) neverImported.push(compName);
});

const services = getAllFiles('services', '.ts');
const rootFiles = ['test.js', 'testAPI.js', 'testProdAPI.js', 'testSyntax.js', 'fcm-trigger-sample.js'];

const neverImportedServices = [];
services.forEach(serv => {
  const servName = path.basename(serv, '.ts');
  let isImported = false;
  for (const file of allTextFiles) {
    if (file === serv) continue;
    const content = fs.readFileSync(file, 'utf8');
    if (content.includes(`/${servName}'`) || content.includes(`/${servName}"`)) {
      isImported = true;
      break;
    }
  }
  if (!isImported) neverImportedServices.push(servName);
});

console.log("Unused services:");
console.log(neverImportedServices);
console.log("Unused root files:");
console.log(rootFiles);
