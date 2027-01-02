import { AppPicture, Avatar, List, ListRow, Pill, Tile, Tiles } from '@zigordev/ui';
import { useTranslations } from 'next-intl';
import { sampleRound } from '../../../lib/sample-round.ts';
import { Logo } from '../logo.tsx';

const rows = 4;

export function Picture() {
  const t = useTranslations('front');
  const { team, person, number, set, all, bets, matches } = sampleRound;
  return (
    <AppPicture
      label={t('pictureLabel')}
      start={
        <>
          <Logo size={20} />
          {team}
        </>
      }
      end={<Avatar name={person} size="sm" />}
      title={t('pictureRound', { number })}
    >
      <Tiles layout="row">
        <Tile label={t('pictureSet')} value={t('pictureSetOf', { set, all })} />
        <Tile label={t('pictureBets')} value={bets} />
      </Tiles>
      <List>
        {matches.slice(0, rows).map(({ place, teams, owner, signs }) => (
          <ListRow
            key={place}
            position={place}
            lead={<Avatar name={owner} size="sm" />}
            title={teams}
            detail={owner}
            end={<Pill tone="accent">{signs}</Pill>}
          />
        ))}
      </List>
    </AppPicture>
  );
}
