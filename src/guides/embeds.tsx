// The diagrams a guide's text can place with {{name}}. `cite` is a source number the diagram's caption points to.
import type { ReactNode } from 'react';
import { RankChart } from './HandRankings';
import { StartingStack } from './HomeGames';
import { HandChart } from './Preflop';
import { IcmChart } from './TournamentVsCash';
import { BluffChart, BoardTextures, HandFlow, PlayerTypes, PotOddsBar, RangeGrid, SidePotDiagram, TableAnatomy, TableDiagram } from './diagrams';
import { Cite } from './ui';

const cited = (n?: number) => (n ? <Cite n={n} /> : undefined);

export const EMBEDS: Record<string, (cite?: number) => ReactNode> = {
  'table-anatomy': () => <TableAnatomy />,
  'hand-flow': () => <HandFlow />,
  'side-pot': () => <SidePotDiagram />,
  'rank-chart': (n) => <RankChart cite={cited(n)} />,
  'table-9': () => <TableDiagram />,
  'table-6': () => <TableDiagram initial={6} />,
  'range-grid': () => <RangeGrid />,
  'hand-chart': () => <HandChart />,
  'starting-stack': () => <StartingStack />,
  'icm-chart': () => <IcmChart />,
  'board-textures': (n) => <BoardTextures cite={cited(n)} />,
  'pot-odds-bar': () => <PotOddsBar />,
  'bluff-chart': () => <BluffChart />,
  'player-types': () => <PlayerTypes />,
};
