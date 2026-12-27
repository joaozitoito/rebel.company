// Classes do Tailwind que se repetem no painel. O que aparece uma vez só fica direto na tela.
const botao =
  "flex min-h-[49px] w-full items-center justify-center border-[1.5px] px-3.5 py-3 text-center text-[13px] font-semibold disabled:opacity-60";
export const primario = `${botao} border-vermelho bg-vermelho text-papel shadow-[2px_2px_0_#111]`;
/** Botão que confirma algo bom: aprovar, sinal pago, concluir. */
export const positivo = `${botao} border-verde bg-verde text-papel shadow-[2px_2px_0_#111]`;
export const secundario = `${botao} border-tinta bg-papel-claro whitespace-nowrap`;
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
  "bg-vermelho px-1.5 py-0.5 text-[11px] font-semibold text-papel data-[tom=cinza]:bg-cinza data-[tom=fita]:bg-fita data-[tom=fita]:text-tinta data-[tom=tinta]:bg-tinta data-[tom=ok]:bg-verde data-[tom=feito]:bg-verde-claro data-[tom=feito]:text-verde data-[tom=espera]:bg-ambar data-[tom=espera]:text-tinta";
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
export const placa =
  "font-placa leading-none font-black tracking-[0.02em] uppercase";
export const lateral =
  "hidden flex-col gap-[22px] border-l border-tinta bg-papel-escuro px-6 py-7 xl:-mt-[106px] xl:flex";
export const numeros =
  "-mt-3 text-[13px] text-tinta-suave [&_dd]:text-[15px] [&_dd]:font-bold [&_dd]:text-tinta [&>div]:flex [&>div]:justify-between [&>div]:border-t [&>div]:border-tinta [&>div]:pt-2 [&>div]:pb-4";
export const aviso =
  "flex justify-between bg-ambar px-3.5 py-3 text-sm font-semibold text-tinta";
export const pilula =
  "flex min-h-11 items-center gap-1.5 rounded-2xl border border-tinta px-3 text-[13px] font-semibold aria-pressed:bg-tinta aria-pressed:text-papel aria-[current=true]:bg-tinta aria-[current=true]:text-papel lg:min-h-9";
export const flutuante =
  "fixed right-4 bottom-[calc(88px+var(--selo))] z-10 rounded-full bg-vermelho px-[22px] py-4 font-placa text-lg leading-none font-black tracking-[0.04em] text-papel shadow-[0_6px_16px_#330d0d59] lg:hidden";
export const ficha =
  "flex flex-col [&>div]:flex [&>div]:justify-between [&>div]:gap-4 [&>div]:border-t [&>div]:border-tinta/15 [&>div]:py-3 [&_dd]:text-right [&_dd]:text-sm [&_dd]:font-medium [&_dt]:shrink-0 [&_dt]:text-[13px] [&_dt]:text-tinta-suave";
export const terminou =
  "flex flex-col gap-3 border border-tinta bg-papel-claro p-3.5 lg:bg-papel [&>h3]:font-placa [&>h3]:text-xl [&>h3]:leading-none [&>h3]:font-black [&>h3]:uppercase lg:[&>h3]:font-[inherit] lg:[&>h3]:text-sm lg:[&>h3]:font-semibold lg:[&>h3]:normal-case";
