// api/_page-abs.js — id элементов, которые расчёт страницы может менять, помимо найденных автоматически (WRITE_IDS ядра).
// Найдены перебором сценариев (tools/_disc.mjs); сервер отдаёт их состояние «абсолютно» (иначе страница залипает в прошлом результате),
// а при входе гостя страница возвращает их в исходное состояние.
export const ABS = {
  'stena-kladka-sp': ['pilHint', 'muHint', 'rhoHint', 'eeHint', 'rowMortarType', 'rowHighQuality', 'figPlan', 'figSec', 'resultBox', 'kValue', 'verdictText', 'detailText', 'utilNote', 'chkStr', 'chkStrBadge', 'chkCrack', 'chkShJ', 'chkShJBadge', 'chkShB', 'chkShBBadge', 'rowPlane', 'chkPlane', 'chkPlaneBadge', 'chkElim', 'chkElimBadge', 'chkBeta', 'chkBetaBadge', 'chkScheme', 'chkSchemeBadge', 'rowCompare', 'sectionsTable', 'epures', 'stepsOut', 'geomWarn', 'pageSub', 'chkCompare', 'chkMu', 'validationBanner', 'printBtn', 'rowBrickUnit', 'lblBrickGrade', 'rowVoidness', 'reinfCard', 'meshSet', 'chkCompareBadge', 'chkMuBadge', 'rowMortarGrade', 'mortarWarn'],
  'stolb-kladka-sp': ['validationBanner', 'printBtn', 'resultBox', 'verdictText', 'detailText', 'kValue', 'stepsOut', 'geomWarn', 'rowCompare', 'pageSub', 'rowMortarType', 'rowHighQuality', 'chkCompare', 'chkBeta', 'chkBetaBadge', 'chkMu', 'chkRsk', 'chkRskBadge', 'chkMuBadge', 'chkCompareBadge', 'mortarWarn'],
  'prostenok-kladka': ['rho2Field', 'groupHint', 'deltaHint', 'fbHint', 'customSizeField', 'mortarTypeHint', 'mortarField', 'gammaHint', 'phiInfField', 'creepHint', 'errNote', 'resBox', 'verdict', 'detail', 'checks', 'warnNote', 'steps', 'reinfInfo', 'selfWOut', 'rho2Hint', 'matNote', 'geomNote', 'nKnHint', 'reinfRef'],
  'stolb-kladka-vnecentr': ['validationBanner', 'printBtn', 'resultBox', 'verdictText', 'detailText', 'kValue', 'stepsOut', 'geomWarn', 'rowCompare', 'pageSub', 'rowMortarType', 'rowHighQuality', 'chkCompare', 'chkStr', 'chkStrBadge', 'chkCrack', 'chkCrackBadge', 'chkElim', 'chkElimBadge', 'chkBeta', 'chkBetaBadge', 'chkMu', 'chkCompareBadge', 'chkMuBadge', 'meshWarn', 'mortarWarn'],
};

// Элементы без id, которыми расчёт управляет по классам/видимости (путь: id ближайшего предка и индексы среди элементов-детей).
export const PLAIN = {
  'stena-kladka-sp': [{"r":"geomCard","p":[1,0,0,0,5]},{"r":"geomCard","p":[1,0,0,0,7]},{"r":"geomCard","p":[1,0,0,0,8]},{"r":"geomCard","p":[1,0,0,1,2]},{"r":"matCard","p":[0,2]},{"r":"matCard","p":[0,3]},{"r":"matCard","p":[0,4]},{"r":"matCard","p":[0,5]},{"r":"reinfCard","p":[0,2]},{"r":"reinfCard","p":[0,3]},{"r":"reinfCard","p":[0,4]},{"r":"resultCard","p":[1,11]},{"r":"geomCard","p":[1,0,0,0,10]},{"r":"geomCard","p":[1,0,0,0,11]},{"r":"geomCard","p":[1,0,0,0,12]},{"r":"geomCard","p":[1,0,0,0,13]},{"r":"geomCard","p":[1,0,0,2,1]}],
  'stolb-kladka-sp': [{"r":"reinfCard","p":[0,2]},{"r":"reinfCard","p":[0,3]},{"r":"reinfCard","p":[0,4]},{"r":"reinfCard","p":[0,5]},{"r":"resultCard","p":[1,3]},{"r":"resultCard","p":[1,4]}],
  'stolb-kladka-vnecentr': [{"r":"reinfCard","p":[0,2]},{"r":"reinfCard","p":[0,3]},{"r":"reinfCard","p":[0,4]},{"r":"reinfCard","p":[0,5]},{"r":"resultCard","p":[1,6]}],
};
