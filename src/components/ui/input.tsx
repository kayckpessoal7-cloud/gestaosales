import * as React from "react";

import { cn } from "@/lib/utils";

// Campos nativos de data/hora/mês/semana são desenhados pelo próprio
// sistema (iOS, Android ou o navegador do computador), não pelo nosso CSS.
// Se a pessoa usa fonte do sistema maior (ou em alguns Androids), o controle
// nativo pode precisar de mais altura do que a caixa — com "height" fixo o
// texto/ícone vazam para fora do quadrinho. Por isso esses tipos recebem
// altura mínima (pode crescer) em vez de altura fixa (nunca encolhe nem
// deixa vazar).
const TIPOS_COM_CONTROLE_NATIVO = new Set(["date", "time", "datetime-local", "month", "week"]);

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    const controleNativo = type != null && TIPOS_COM_CONTROLE_NATIVO.has(type);
    return (
      <input
        type={type}
        className={cn(
          "flex h-9 w-full rounded-lg border border-input bg-black/20 px-3 py-1 text-base shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:border-primary/60 focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
          className,
          controleNativo && "h-auto min-h-12 py-2.5 leading-normal",
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";

export { Input };
