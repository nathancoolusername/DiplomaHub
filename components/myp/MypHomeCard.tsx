import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Paper } from "@/components/design/Paper";
import { h3, press, sm } from "@/components/design/kit";
import { PenScore } from "@/components/home/marked/pen";

/** Home, MYP students only, at the top: the way to their MYP page. */
export function MypHomeCard() {
  return (
    <Paper raised className="p-lg pr-lg flex flex-col sm:flex-row sm:items-center sm:justify-between gap-md" margin={<PenScore className="text-[1.3rem]">MYP</PenScore>}>
      <div className="flex flex-col gap-1">
        <h2 className={h3}>Your MYP page</h2>
        <p className="text-body-md text-on-surface-variant">Personal Project countdown, MYP resources and coursework reviews.</p>
      </div>
      <Link href="/myp" className={`${press} ${sm} self-start sm:self-auto`}>
        Open <ArrowRight size={16} aria-hidden="true" />
      </Link>
    </Paper>
  );
}
