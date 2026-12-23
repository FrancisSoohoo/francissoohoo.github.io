// The one place for contact details. Every poster, sign and page reads them from here: fill in the phone number and it appears everywhere.
window.CONTACT = {
  name: 'Francis Soo-Hoo',
  email: 'francis.soo-hoo25@imperial.ac.uk',
  phone: '', // e.g. '+44 7000 000000'. Left empty, no line is printed for it
  instagram: 'sicnard.0',
  linkedin: 'https://www.linkedin.com/in/SiuTsunSoo-Hoo',
  // the lines a poster can print, longest first: [what it is, what it says, what a click copies]
  get lines() { return [['Email', this.email, this.email], ['Instagram', '@' + this.instagram, '@' + this.instagram], this.phone && ['Phone', this.phone, this.phone]].filter(Boolean); },
};
