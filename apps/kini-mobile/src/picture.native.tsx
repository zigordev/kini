import { AppPicture, Avatar, List, ListRow, Pill, Tile, Tiles } from '@zigordev/ui-native';
import { useTranslations } from 'use-intl';
import { sampleRound } from '../../kini-web/src/lib/sample-round';
import { AppBrand } from './brand.native';

export function Picture() {
  const t = useTranslations('front');
  const { team, person, number, set, all, bets, matches } = sampleRound;
  return (
    <AppPicture
      label={t('pictureLabel')}
      start={<AppBrand size="sm" name={team} />}
      end={<Avatar name={person} />}
      title={t('pictureRound', { number })}
    >
      <Tiles layout="row">
        <Tile label={t('pictureSet')} value={t('pictureSetOf', { set, all })} />
        <Tile label={t('pictureBets')} value={bets} />
      </Tiles>
      <List>
        {matches.map(({ place, teams, owner, signs }) => (
          <ListRow
            key={place}
            position={place}
            lead={<Avatar name={owner} />}
            title={teams}
            detail={owner}
            end={<Pill tone="accent">{signs}</Pill>}
          />
        ))}
      </List>
    </AppPicture>
  );
}
