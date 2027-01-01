'use strict';
// All displayed scenarios come from a local, generated file. Nothing is posted.
(() => {
  const id = name => document.getElementById(name);
  const defaultIntro = id('intro').textContent;
  const make = (tag, text, className) => {
    const e = document.createElement(tag);
    if (text != null) e.textContent = text;
    if (className) e.className = className;
    return e;
  };
  function choices(target, items, choose) {
    target.replaceChildren(...items.map((item, i) => {
      const button = make('button', item.label);
      button.type = 'button';
      button.addEventListener('click', () => choose(i));
      return button;
    }));
  }
  function mark(target, index) {
    Array.from(target.children).forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
  }
  function showGroup(index, initial = 0) {
    const group = reviewCases[index];
    mark(id('groups'), index);
    id('intro').textContent = group.intro || defaultIntro;
    id('choices').hidden = group.cases.length === 1;
    id('question').textContent = group.question;
    function showCase(selected) {
      const item = group.cases[selected];
      mark(id('choices'), selected);
      const ticket = group.id === 'flap' && item.label === 'STRAW5';
      id('receipt').hidden = !ticket;
      document.querySelector('h1').textContent = group.heading || (ticket ? 'STRAW5 ticket receipt' : group.id === 'flap' ? 'Flap launch records' : group.id === 'inventory' ? 'OpenFour inventory' : 'Which bids survive?');
      if (group.id === 'flap') history.replaceState(null, '', ticket ? '#straw5' : '#flap');
      id('steps').replaceChildren(...item.steps.map(([title, detail, receipts], i) => {
        const line = make('div', null, 'step');
        const number = make('span', '0' + (i + 1), 'num');
        const body = make('div');
        body.append(make('h3', title), make('p', detail));
        if (receipts) {
          const links = make('div', null, 'tx-links');
          for (const {label, url, block} of receipts) {
            const link = make('a', label + ' ↗');
            link.href = url;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            link.title = label + ' on BscScan · Block ' + block.toLocaleString('en-US');
            link.setAttribute('aria-label', link.title);
            links.append(link);
          }
          body.append(links);
        }
        line.append(number, body);
        return line;
      }));
      id('sources').replaceChildren(make('span','Evidence','label'), ...group.files.map(([label, path]) => {
        const link = make('a', label + ' ↗');
        link.href = '../evidence/' + path + '.json';
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        return link;
      }));
      id('verdict').textContent = item.verdict;
      id('why').textContent = item.why;
      id('measure').textContent = item.measure;
      id('contract').hidden = !group.contract;
      if (group.contract) {
        id('contractLink').href = group.contract.url;
        id('contractLink').textContent = group.contract.address;
      }
      id('detail').textContent = group.boundary;
    }
    choices(id('choices'), group.cases, showCase);
    showCase(initial);
  }
  choices(id('groups'), reviewCases, i => {
    history.replaceState(null, '', '#' + reviewCases[i].id);
    showGroup(i);
  });
  const fromURL = () => {
    const ticket = location.hash === '#straw5';
    const index = Math.max(0, reviewCases.findIndex(g => g.id === (ticket ? 'flap' : location.hash.slice(1))));
    showGroup(index, ticket ? reviewCases[index].cases.findIndex(c => c.label === 'STRAW5') : 0);
  };
  window.addEventListener('hashchange', fromURL);
  fromURL();
})();
