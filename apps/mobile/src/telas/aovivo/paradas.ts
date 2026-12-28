// O nome de cada bola parada: no aviso do campinho, antes da cena dela, e no rodapé da cena. Versão web: PARADAS em campinho.js
import type {BolaParada} from "@jogo/motor/replay";

export const PARADAS: Record<BolaParada, string> = {esc: "Escanteio", fal: "Falta", lat: "Lateral", pen: "Pênalti"};
