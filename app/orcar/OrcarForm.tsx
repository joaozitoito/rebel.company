"use client";
/* eslint-disable @next/next/no-img-element -- SVGs do Figma e prévia local da foto */

import { type FormEvent, useRef, useState, useTransition } from "react";
import { CORES, FOTO_MAX, LOCAIS, TAMANHOS, VEZES } from "@/lib/orcamento";
import s from "../agendar/agendar.module.css";
import { pedirOrcamento } from "./actions";
import o from "./orcar.module.css";

/** Foto do celular (vários MB) -> JPEG de até 1280px. Fundo branco pra print com transparência. */
async function encolher(arquivo: File) {
  const img = await createImageBitmap(arquivo);
  const escala = Math.min(1, 1280 / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.width * escala));
  canvas.height = Math.max(1, Math.round(img.height * escala));
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  for (const qualidade of [0.8, 0.5]) {
    const jpeg = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", qualidade));
    if (jpeg && jpeg.size <= FOTO_MAX) return jpeg;
  }
  throw new Error("foto grande demais");
}

export default function OrcarForm() {
  const [foto, setFoto] = useState<{ jpeg: Blob; previa: string } | null>(null);
  const [lendoFoto, startFoto] = useTransition();
  const [erro, setErro] = useState("");
  const [enviando, startEnviar] = useTransition();
  const arquivo = useRef<HTMLInputElement>(null);

  function trocarFoto(nova: typeof foto) {
    if (foto) URL.revokeObjectURL(foto.previa);
    setFoto(nova);
    arquivo.current!.value = ""; // deixa escolher o mesmo arquivo de novo
  }

  function anexar(f?: File) {
    if (!f) return;
    setErro("");
    startFoto(async () => {
      try {
        const jpeg = await encolher(f);
        trocarFoto({ jpeg, previa: URL.createObjectURL(jpeg) });
      } catch {
        trocarFoto(null);
        setErro("Não deu pra abrir essa imagem. Tenta outra foto ou um print?");
      }
    });
  }

  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErro("");
    const fd = new FormData(e.currentTarget);
    if (foto) fd.set("foto", foto.jpeg, "referencia.jpg");
    startEnviar(async () => {
      const r = await pedirOrcamento(fd); // sucesso faz redirect no servidor; aqui só chega erro
      if (r) setErro(r.erro);
    });
  }

  const ocupado = enviando || lendoFoto;
  const rotuloEnviar = enviando ? "Enviando…" : "Enviar pelo WhatsApp";

  return (
    <form className={`${s.ficha} ${o.papel} ${o.papelIdeia}`} onSubmit={enviar}>
      <img src="/rebel/fita.svg" alt="" className={`${s.fita} ${s.fitaEsq}`} />
      <img src="/rebel/fita.svg" alt="" className={`${s.fita} ${s.fitaDir}`} />
      <div className={`${s.fichaConteudo} ${o.conteudo}`}>
        <fieldset className={s.passo}>
          <Passo n={1}>A ideia</Passo>
          <div className={o.campo}>
            <label htmlFor="ideia">descreve do teu jeito</label>
            <textarea
              id="ideia"
              name="ideia"
              required
              minLength={3}
              maxLength={1000}
              placeholder="uma rosa fine line no antebraço, algo delicado…"
            />
          </div>
          <div className={o.anexo}>
            <label className={o.anexar}>
              <input
                ref={arquivo}
                type="file"
                accept="image/*"
                className={o.escondido}
                onChange={(e) => anexar(e.target.files?.[0])}
              />
              {foto && <img src={foto.previa} alt="Tua referência" />}
              <span>{lendoFoto ? "abrindo a foto…" : foto ? "referência anexada" : "referência: foto, print ou desenho"}</span>
              <b>{foto ? "trocar" : "+ anexar"}</b>
            </label>
            {foto && (
              <button type="button" className={o.tirar} onClick={() => trocarFoto(null)}>
                tirar
              </button>
            )}
          </div>
        </fieldset>

        <fieldset className={s.passo}>
          <Passo n={2}>Onde e tamanho</Passo>
          <Opcoes nome="local" rotulo="Lugar do corpo" valores={LOCAIS} />
          <Opcoes nome="tamanho" rotulo="Tamanho" valores={TAMANHOS} />
        </fieldset>

        <fieldset className={s.passo}>
          <Passo n={3}>Cor e 1ª vez</Passo>
          <div className={o.duplas}>
            <Opcoes nome="cor" rotulo="Cor" valores={CORES} />
            <Opcoes nome="vez" rotulo="Primeira tattoo?" valores={VEZES} />
          </div>
        </fieldset>

        <fieldset className={s.passo}>
          <Passo n={4}>Contato</Passo>
          <div className={o.contato}>
            <div className={o.campo}>
              <label htmlFor="nome">teu nome</label>
              <input id="nome" name="nome" required maxLength={80} autoComplete="name" placeholder="como a gente te chama" />
            </div>
            <div className={o.campo}>
              <label htmlFor="whatsapp">whatsapp</label>
              <input
                id="whatsapp"
                name="whatsapp"
                required
                type="tel"
                autoComplete="tel-national"
                placeholder="(53) 9 ____-____"
              />
            </div>
          </div>
          {erro && (
            <p className={s.erro} role="alert">
              {erro}
            </p>
          )}
          <button type="submit" className={`${s.botao} ${s.botaoTinta} ${o.enviar}`} disabled={ocupado}>
            {rotuloEnviar}
            <img src="/rebel/seta.svg" alt="" width={26} height={26} />
          </button>
          <p className={s.aviso}>
            Ao enviar, você concorda com a <a href="/privacidade">política de privacidade</a>.
          </p>
        </fieldset>
      </div>

      {/* Celular: ação principal na zona do polegar */}
      <div className={`${s.barraFixa} ${o.barra}`}>
        <div className={s.barraResumo}>
          <span className={s.barraQuando}>tatuador</span>
          <span className={s.barraTotal}>Emerson</span>
        </div>
        <button type="submit" className={s.confirmar} disabled={ocupado}>
          {rotuloEnviar}
          <img src="/rebel/seta.svg" alt="" width={21} height={21} />
        </button>
      </div>
    </form>
  );
}

const Passo = ({ n, children }: { n: number; children: string }) => (
  <legend className={s.passoTitulo}>
    <span className={s.passoNum}>{n}</span>
    <span className={s.passoNome}>{children}</span>
  </legend>
);

/** Chips do Figma por cima de radios nativos: teclado e "obrigatório" vêm do navegador. */
const Opcoes = ({ nome, rotulo, valores }: { nome: string; rotulo: string; valores: string[] }) => (
  <div className={s.chips} role="radiogroup" aria-label={rotulo}>
    {valores.map((v) => (
      <label key={v} className={o.chip}>
        <input type="radio" name={nome} value={v} required className={o.escondido} />
        {v}
      </label>
    ))}
  </div>
);
