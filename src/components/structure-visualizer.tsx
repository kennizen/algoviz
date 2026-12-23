import type { StructureAlgorithm } from "@/algorithms/structure";
import { SceneStage } from "./scene-stage";
import { StructureInput } from "./structure-input";
import { Visualizer } from "./visualizer";

export function StructureVisualizer({ structure }: { structure: StructureAlgorithm }) {
  return (
    <Visualizer
      algorithm={structure}
      initial={structure.sample}
      stage={(frame, duration) => <SceneStage frame={frame} duration={duration} />}
      count={(frame) => frame.count}
      facts={
        <div>
          <dt className="text-muted">{structure.fact.label}</dt>
          <dd>{structure.fact.value}</dd>
        </div>
      }
      // A new operation starts the form again, with the fields that operation needs.
      input={(run, { current, operation }) => (
        <StructureInput key={operation} structure={structure} current={current} operation={operation} onSubmit={run} />
      )}
    />
  );
}

/** The page for one data structure. The app downloads this file with the first page of its kind. */
export default function Page({ algorithm }: { algorithm: StructureAlgorithm }) {
  // The key gives each one its own player, so nothing carries over.
  return <StructureVisualizer key={algorithm.slug} structure={algorithm} />;
}
