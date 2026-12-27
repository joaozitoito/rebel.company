"use client";

import { useState } from "react";
import Editar from "./Editar";
import * as s from "../../ui";

export default function NovoCliente() {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <button className={`${s.primario} lg:w-auto!`} onClick={() => setAberto(true)}>+ Novo cliente</button>
      {aberto && <Editar fechar={() => setAberto(false)} />}
    </>
  );
}
