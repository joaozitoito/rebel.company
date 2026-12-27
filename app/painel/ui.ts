// Classes do Tailwind que se repetem no painel. O que aparece uma vez só fica direto na tela.
const botao =
  "flex min-h-[49px] w-full items-center justify-center border-[1.5px] px-3.5 py-3 text-center text-[13px] font-semibold disabled:opacity-60";
export const primario = `${botao} border-vermelho bg-vermelho text-papel shadow-[2px_2px_0_#111]`;
export const secundario = `${botao} border-tinta bg-papel-claro`;
export const perigo =
  "text-vermelho";
export const linkVermelho =
  "w-fit py-1.5 text-sm font-semibold text-vermelho underline";
export const campo =
  "flex min-w-0 flex-col gap-1.5";
export const rotulo =
  "text-xs font-semibold tracking-[0.08em] text-tinta-suave uppercase lg:font-medium lg:tracking-normal lg:normal-case";
export const entrada =
  "min-h-[47px] w-full min-w-0 border-[1.5px] border-tinta bg-papel-claro px-3.5 text-base lg:bg-papel lg:text-sm";
export const check =
  "flex items-center gap-2 text-sm lg:text-[13px] [&>input]:size-5 [&>input]:shrink-0 [&>input]:accent-tinta";
export const erro =
  "border-l-4 border-vermelho bg-papel-escuro px-3 py-2 text-sm font-medium";
export const etiqueta =
  "bg-vermelho px-1.5 py-0.5 text-[11px] font-semibold text-papel data-[tom=cinza]:bg-cinza data-[tom=fita]:bg-fita data-[tom=fita]:text-tinta data-[tom=tinta]:bg-tinta";
export const conteudo =
  "flex flex-col gap-4 p-4 lg:px-8 lg:pt-0";
export const nota =
  "text-[13px] text-cinza";
export const vazio =
  "py-6 text-sm text-tinta-suave";
export const dupla =
  "flex gap-2";
export const rodape =
  "flex gap-2.5 lg:justify-end lg:pt-1.5 lg:[&>button]:w-auto";
export const janelaCorpo =
  "flex flex-col gap-4";
export const avatar =
  "grid size-8 shrink-0 place-items-center rounded-full bg-fita text-sm font-semibold text-tinta";
export const soCelular =
  "lg:hidden";
export const soComputador =
  "max-lg:hidden";
