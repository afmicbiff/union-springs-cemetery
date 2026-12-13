import React from 'react';
import { Link } from 'react-router-dom';

const today = new Date().getFullYear();
const eras = [
  ['All eras',1816,today,'From the bayou to the burial ground','The local account traces the settlement to 1816 and names four people buried at Union Springs in 1900. Choose an era to follow the stories of the people who cared for this ground.'],
  ['Early community',1816,1899,'A coffin crosses the frozen bayou','In 1899, when the ferry stopped running, neighbors helped carry out Eva Mae Coyle’s burial plans by pushing her coffin across the ice to reach Old Sarepta Cemetery. The story shows how much families depended on one another before the first Union Springs burials described here.'],
  ['First burials',1900,1978,'Beneath the old sycamore','Sam Rogers asked his friends to bury him under the tree east of the church. They honored his wish in 1900. No marker recorded his name, but the community’s account preserved it alongside those of three others buried that year.'],
  ['Preservation',1979,1990,'A shared responsibility','In 1979, members and descendants formed a committee to fund cemetery upkeep. In 1990, the family of World War II veteran Cebran “Doc” Strange raised a flagpole in his memory. Care for the grounds became a way to remember individuals together.'],
  ['Interment today',1991,today,'Keeping a record for families','Today the Association oversees grave marking and maps urn placements. A plot can hold up to three urns, allowing families to share a resting place and giving future generations a record of where to visit.']
];

export default function EraGuide({range, onChoose}) {
  const active = eras.find(([,start,end]) => range[0] === start && range[1] === end);
  return <section aria-label="Explore by era" className="rounded-xl border border-stone-300 bg-stone-50 overflow-hidden">
    <div role="group" aria-label="Historical eras" className="grid grid-cols-2 md:grid-cols-5 gap-px bg-stone-300">
      {eras.map(era => <button key={era[0]} aria-pressed={active === era} onClick={() => onChoose([era[1],era[2]])}
        className={`first:col-span-2 md:first:col-span-1 text-left px-4 py-3 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-400 ${active === era ? 'bg-teal-800 text-stone-50' : 'bg-stone-50 hover:bg-teal-50 text-stone-800'}`}>
        <span className="block text-xs tracking-wide mb-1">{era[1]} – {era[2] === today ? 'Present' : era[2]}</span>
        <span className="font-semibold text-sm">{era[0]}</span>
      </button>)}
    </div>
    {active && <div aria-live="polite" className="p-5 md:px-7 md:grid md:grid-cols-[1fr_2.3fr] gap-6 border-t border-stone-200">
      <h2 className="text-teal-900 mb-2">{active[3]}</h2>
      <p className="text-sm md:text-base text-stone-700">{active[4]} {active === eras[4] && <Link to="/Services" className="underline text-teal-800">Read burial guidelines</Link>}</p>
    </div>}
  </section>;
}