export function unitFactor(unit){const factor={mm:.001,cm:.01,m:1}[unit];if(!factor)throw Error('Ogiltig måttenhet');return factor;}
