// Concise MGM notes adapted from the club-provided Blighted Wilds reference.
// These are play aids, not full rules or official deployment diagrams.
const plans = {
  treasures: {
    setup: "Metà nord e sud. Ogni giocatore prepara tre gruppi di ingredienti nel proprio territorio.",
    outcome: "Dal terzo round, controllate a fine round se solo un giocatore ha portato il raccolto vicino a un gruppo amico. Altrimenti, a fine partita prevale chi ha più unità con un gettone; a pari merito è pareggio.",
    goals: ["Dal round 3: a fine round porta un’unità con raccolto entro 1″ da un gruppo amico.", "A fine partita, confronta quante unità hanno un gettone raccolto."]
  },
  forest_fortress: {
    setup: "Territori separati verticalmente. Assegnate attaccante e difensore; il difensore colloca la roccaforte.",
    outcome: "A fine partita conta solo se la roccaforte è stata distrutta. Se resiste, vince il difensore.",
    goals: ["Attaccante: distruggi la roccaforte.", "Difensore: tieni in piedi la roccaforte fino alla fine."]
  },
  maze: {
    vp: true,
    setup: "Metà nord e sud con ingressi sui bordi; designate tre riferimenti di navigazione.",
    outcome: "A fine turno segnate 3 PV per ciascun riferimento controllato e altri 2 per ciascuno di questi non conteso.",
    goals: ["A fine turno, controlla i riferimenti di navigazione.", "Verifica quali riferimenti controllati non sono contesi."]
  },
  cursed_seed: {
    setup: "Territori a est e ovest intorno a una zona neutrale; il seme parte al centro.",
    outcome: "Se a fine partita il seme è interamente nel territorio di un giocatore, vince l’altro. Altrimenti è pareggio.",
    goals: ["A fine partita, lascia il seme interamente nel territorio avversario."]
  },
  spring: {
    setup: "Scorta a ovest, imboscata sui fianchi nord e sud, fuga a est. La scorta designa l’unità ferita.",
    outcome: "Verificate la fuga a fine round. Se non avviene prima della fine della battaglia, vince chi tende l’imboscata.",
    goals: ["Scorta: a fine round porta l’unità ferita entro 6″ dal bordo di fuga e fuori dal combattimento.", "Imboscata: impedisci la fuga fino a fine partita."]
  },
  tainted_vessels: {
    setup: "Metà nord e sud. Il riferimento indica una griglia 4 × 4 con settori numerati, ma non ne mostra la disposizione.",
    outcome: "A fine partita vince chi ha purificato più elementi di terreno; a pari merito è pareggio.",
    goals: ["Purifica il terreno per la tua armata.", "A fine partita, confronta il totale delle purificazioni dei due giocatori."]
  },
  treacherous_crossing: {
    setup: "Metà ovest ed est; il ponte in rovina è al centro.",
    outcome: "A fine round, chi controlla da solo il ponte vince se la stabilizzazione comune è almeno 120. Se nessuno ci riesce, è pareggio.",
    goals: ["Portate insieme la stabilizzazione del ponte a 120 o più.", "A fine round, controlla il ponte senza che lo controlli l’avversario."]
  },
  emergency_supplies: {
    setup: "Cinque zone di raccolta, con al massimo una nel territorio amico per giocatore. Per il confine dei territori serve il diagramma del manuale.",
    outcome: "Dal terzo round controllate a fine round chi ha già conquistato tutte e cinque le zone almeno una volta: se entrambi ci riescono è pareggio. Se nessuno ci riesce, a fine partita confrontate le zone controllate.",
    goals: ["Conquista ciascuna delle cinque zone almeno una volta; verifica a fine round dal terzo in poi.", "Se serve, confronta quante zone controlla ciascun giocatore a fine partita."]
  },
  sacrifice: {
    vp: true,
    setup: "Metà nord e sud con sei obiettivi. L’identità dell’eroe da sacrificare resta segreta fino alla fine.",
    outcome: "A fine turno, 2 PV per obiettivo controllato. Alla rivelazione finale, 20 PV all’avversario di ogni eroe designato che è stato distrutto.",
    goals: ["A fine turno, conta gli obiettivi controllati.", "A fine partita, verifica se l’eroe designato avversario è stato distrutto."]
  },
  life_alignment: {
    setup: "Territori nei quadranti nord-ovest e sud-est; quattro nodi lungo la diagonale, due per quadrante.",
    outcome: "Controllare tutti e quattro i nodi a fine turno vale una vittoria maggiore. Altrimenti prevale chi ne controlla di più a fine partita; a pari merito è pareggio.",
    goals: ["A fine turno, controlla tutti e quattro i nodi.", "Se serve, confronta i nodi controllati a fine partita."]
  },
  creeping_roots: {
    vp: true,
    setup: "Metà ovest ed est, un albero madre per territorio. Tenete traccia del terreno che si collega agli alberi.",
    outcome: "A fine turno, 5 PV per albero madre controllato; il terreno collegato conta per la contesa.",
    goals: ["A fine turno, conta gli alberi madre controllati."]
  },
  purity_or_decay: {
    vp: true,
    setup: "Un territorio centrale e uno esterno; all’inizio tutto il terreno idoneo è contaminato.",
    outcome: "Vince chi ha più PV a fine partita; a pari merito è pareggio.",
    goals: [
      "A fine turno: 5 PV per ciascun elemento di terreno purificato dalla tua armata.",
      "5 PV quando distruggi un’unità nemica che aveva purificato del terreno.",
      "10 PV quando una tua unità purifica la fonte della contaminazione.",
      "10 PV quando distruggi l’unità nemica che ha purificato la fonte.",
      "10 PV se controlli la fonte a fine partita."
    ]
  }
};
export const blightedPlan = id => Object.hasOwn(plans, id) ? plans[id] : null;
export const usesTablePoints = draft => !draft.glory || blightedPlan(draft.placeId)?.vp === true;
export const blightedVPTiebreak = "Alla fine, se i PV sono pari, confrontate gli elementi di terreno purificati per l’eventuale vittoria minore.";
