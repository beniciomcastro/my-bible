// Mapa inicial e seguro para tornar clicáveis termos bíblicos frequentes.
// Observação: a ARA em JSON não está tagueada palavra por palavra com Strong.
// Por isso, este mapa evita marcar tudo por adivinhação e só ativa termos comuns.

const BASE = {
  deus: { AT: "H0430", NT: "G2316" },
  senhor: { AT: "H3068", NT: "G2962" },
  jesus: { NT: "G2424" },
  cristo: { NT: "G5547" },
  espírito: { AT: "H7307", NT: "G4151" },
  espirito: { AT: "H7307", NT: "G4151" },
  santo: { AT: "H6918", NT: "G0040" },
  santos: { AT: "H6918", NT: "G0040" },
  amor: { AT: "H0160", NT: "G0026" },
  amou: { NT: "G0025" },
  amar: { AT: "H0157", NT: "G0025" },
  fé: { NT: "G4102" },
  fe: { NT: "G4102" },
  graça: { AT: "H2580", NT: "G5485" },
  graca: { AT: "H2580", NT: "G5485" },
  pecado: { AT: "H2398", NT: "G0266" },
  pecados: { AT: "H2398", NT: "G0266" },
  pecador: { AT: "H2400", NT: "G0268" },
  justiça: { AT: "H6666", NT: "G1343" },
  justica: { AT: "H6666", NT: "G1343" },
  justo: { AT: "H6662", NT: "G1342" },
  justos: { AT: "H6662", NT: "G1342" },
  vida: { AT: "H2425", NT: "G2222" },
  morte: { AT: "H4194", NT: "G2288" },
  mundo: { NT: "G2889" },
  palavra: { AT: "H1697", NT: "G3056" },
  verbo: { NT: "G3056" },
  carne: { AT: "H1320", NT: "G4561" },
  homem: { AT: "H0120", NT: "G0444" },
  homens: { AT: "H0120", NT: "G0444" },
  mulher: { AT: "H0802", NT: "G1135" },
  mulheres: { AT: "H0802", NT: "G1135" },
  pai: { AT: "H0001", NT: "G3962" },
  pais: { AT: "H0001", NT: "G3962" },
  filho: { AT: "H1123", NT: "G5207" },
  filhos: { AT: "H1123", NT: "G5207" },
  rei: { AT: "H4428", NT: "G0935" },
  reino: { AT: "H4467", NT: "G0932" },
  céu: { AT: "H8064", NT: "G3772" },
  ceu: { AT: "H8064", NT: "G3772" },
  céus: { AT: "H8064", NT: "G3772" },
  ceus: { AT: "H8064", NT: "G3772" },
  terra: { AT: "H0776", NT: "G1093" },
  pão: { AT: "H3899", NT: "G0740" },
  pao: { AT: "H3899", NT: "G0740" },
  sangue: { AT: "H1818", NT: "G0129" },
  paz: { AT: "H7965", NT: "G1515" },
  verdade: { AT: "H0571", NT: "G0225" },
  caminho: { AT: "H1870", NT: "G3598" },
  luz: { AT: "H0216", NT: "G5457" },
  trevas: { AT: "H2822", NT: "G4655" },
  igreja: { NT: "G1577" },
  oração: { AT: "H8605", NT: "G4335" },
  oracao: { AT: "H8605", NT: "G4335" },
  aliança: { AT: "H1285", NT: "G1242" },
  alianca: { AT: "H1285", NT: "G1242" },
  profeta: { AT: "H5030", NT: "G4396" },
  profetas: { AT: "H5030", NT: "G4396" },
  anjo: { AT: "H4397", NT: "G0032" },
  anjos: { AT: "H4397", NT: "G0032" },
  servo: { AT: "H5650", NT: "G1401" },
  servos: { AT: "H5650", NT: "G1401" },
  sacerdote: { AT: "H3548", NT: "G2409" },
  altar: { AT: "H4196", NT: "G2379" },
  templo: { AT: "H1964", NT: "G2411" },
  evangelho: { NT: "G2098" },
  salvação: { AT: "H3444", NT: "G4991" },
  salvacao: { AT: "H3444", NT: "G4991" },
  salvador: { AT: "H3467", NT: "G4990" },
  sabedoria: { AT: "H2451", NT: "G4678" },
  lei: { AT: "H8451", NT: "G3551" },
  mandamento: { AT: "H4687", NT: "G1785" },
  mandamentos: { AT: "H4687", NT: "G1785" },
  temor: { AT: "H3374", NT: "G5401" },
  alma: { AT: "H5315", NT: "G5590" },
  coração: { AT: "H3824", NT: "G2588" },
  coracao: { AT: "H3824", NT: "G2588" },
  misericórdia: { AT: "H7355", NT: "G1656" },
  misericordia: { AT: "H7355", NT: "G1656" },
  glória: { AT: "H3519", NT: "G1391" },
  gloria: { AT: "H3519", NT: "G1391" },
  poder: { AT: "H0202", NT: "G1411" },
  nome: { AT: "H8034", NT: "G3686" }
};

function normalize(word) {
  return String(word || "")
    .toLowerCase()
    .normalize("NFC")
    .replace(/[’']/g, "");
}

export function getStrongCodeForWord(word, testament = "AT") {
  const key = normalize(word);
  const entry = BASE[key];
  if (!entry) return null;
  return entry[testament] || entry.AT || entry.NT || null;
}
