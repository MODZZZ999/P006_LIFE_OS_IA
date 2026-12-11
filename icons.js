const paths={
logo:'M3 16 11 3h4L7 16z M9 20l8-13 4 7-4 6z',
dashboard:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
calendar:'M4 5h16v16H4z M4 10h16 M8 3v4 M16 3v4',
habit:'M4 13a8 8 0 0 0 14 5 M20 11A8 8 0 0 0 6 6 M3 16v-4h4 M21 8v4h-4 M9 12l2 2 4-5',
chart:'M4 3v18h17 M8 17v-5 M13 17V7 M18 17v-8',
spark:'m12 3 2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z',
memory:'M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1z M12 6v14',
settings:'m9 4 1-2h4l1 2 2 1 2 .3 2 3-1 2v3l1 2-2 3-2 .4-2 1-1 2h-4l-1-2-2-1-2-.5-2-3 1-2v-3l-1-2 2-3L7 5z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
alarm:'M19 13a7 7 0 1 1-14 0 7 7 0 0 1 14 0 M12 9v5h3 M3 6l4-3 M21 6l-4-3 M7 19l-2 2 M17 19l2 2',
work:'M3 7h18v13H3z M8 7V4h8v3 M3 12q9 5 18 0 M10 13h4',
clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M12 6v6l4 2',
target:'M21 12a9 9 0 1 1-9-9 M17 12a5 5 0 1 1-5-5 M12 12l8-8 M17 4h3v3',
check:'m5 12 4 4L19 6',plus:'M12 5v14 M5 12h14',arrow:'M4 12h15 M14 6l6 6-6 6',right:'m9 5 7 7-7 7',left:'m15 5-7 7 7 7',close:'m6 6 12 12 M18 6 6 18',
leaf:'M4 20c1-8 4-14 16-16 0 13-6 17-13 14 M6 18l9-10',
sport:'m2 10 5 5 M4 7l7 7 M13 10l7 7 M17 8l5 5 M7 13l7-7 M10 16l7-7',
drop:'M12 3c-2 4-7 8-7 12a7 7 0 0 0 14 0c0-4-5-8-7-12z',
food:'M4 12h16q-1 8-8 8t-8-8 M2 12h20 M8 9q-2-2 0-5 M13 9q2-2 0-6',
home:'m3 11 9-8 9 8 M5 10v11h14V10 M10 21v-7h4v7',
code:'m8 7-5 5 5 5 M16 7l5 5-5 5 M14 4l-4 16',
shield:'m12 3 8 3v6q0 6-8 10-8-4-8-10V6z M8 12l3 3 5-6',
menu:'M4 6h16 M4 12h16 M4 18h16',edit:'m4 16 12-12 4 4L8 20l-5 1z M14 6l4 4',send:'m3 11 18-8-7 18-3-8z M11 13l10-10',dots:'M4 12h2 M11 12h2 M18 12h2',sun:'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M12 2v3 M12 19v3 M2 12h3 M19 12h3',flag:'M5 22V3q4-3 8 0t7 0v10q-4 3-8 0t-7 0',bell:'M4 17h16l-2-4V9a6 6 0 0 0-12 0v4z M9 20q3 3 6 0'};
export const icon=(name,size=20)=>'<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="'+(name==='logo'?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="'+(paths[name]||paths.spark)+'"/></svg>';

