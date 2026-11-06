// Плавность интерфейса: без размытия подложки, без вечных анимаций в скрытых
// слоях, акцент — стальной голубой, док не перекрывает панель, хроника дописывается.
const assert=require('assert'),fs=require('fs'),path=require('path');
const css=fs.readFileSync(path.join(__dirname,'../src/style.css'),'utf8'),ui=fs.readFileSync(path.join(__dirname,'../src/ui.js'),'utf8');
let passed=0;const test=(name,fn)=>{fn();passed++;console.log('PASS',name);};
test('Нет backdrop-filter: размытие пересчитывалось при каждой перерисовке карты',()=>assert(!/backdrop-filter/.test(css)));
test('Скрытый экран ожидания не крутит анимации',()=>{assert(/#busy:not\(\.on\) \.orb,#busy:not\(\.on\) \.bbar i\{animation:none\}/.test(css));assert(/#busy\{[^}]*visibility:hidden/.test(css));});
test('Нет бесконечной анимации box-shadow у выбранного участника',()=>assert(!/\.floor \.fl\.on\{[^}]*animation/.test(css)));
test('Акцент согласован с хронологией',()=>{assert(!/#7b5cd6|123,92,214/i.test(css));assert(/--acc:#a8cce0/.test(css));});
test('Док уезжает от открытой панели решений',()=>assert(/#game:not\(\.fl\) #dock\{left:366px\}/.test(css)));
test('Хроника дописывает новую карточку с анимацией, а не пересобирает ленту',()=>{assert(/className='ch-item'\+\(k===C\.i\?' enter':''\)/.test(ui));assert(!/body\.innerHTML=html;/.test(ui));assert(/\.ch-item\.enter\{animation:chIn[^}]*backwards\}/.test(css));});
console.log(passed+' ui performance checks passed');
