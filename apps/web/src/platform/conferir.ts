// Confere (npm run typecheck) que as plataformas da interface web cumprem o contrato do motor (motor/src/plataforma.ts).
// Não entra na build: nada importa este arquivo.
import type {Plataforma} from "@jogo/motor/plataforma";
import * as web from "./web.js";
import * as site from "./site.js";

web satisfies Plataforma;
site satisfies Plataforma;
