/** Fout die de speler te zien krijgt (geen bug, maar een ongeldige handeling). */
export class Refuse extends Error {}
export const refuse = (msg) => { throw new Refuse(msg); };
