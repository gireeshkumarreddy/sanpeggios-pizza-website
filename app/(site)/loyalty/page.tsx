import Shell from '@/components/site/Shell';
import { PageHero } from '@/components/site/bits';
import { CoinGame } from '@/components/site/Widgets';
import { Jump, markup } from '@/lib/site/markup';
import { t } from '@/lib/site/texts';
import { pageData, pageMeta } from '@/lib/site/page';

export const revalidate = 10;
const SLUG = 'loyalty';
const SIGNUP = 'https://www.toasttab.com/sanpeggios-pizza-birmingham', CHECK = 'https://www.toasttab.com/sanpeggios-pizza-birmingham/rewardsLookup';
export const generateMetadata = () => pageMeta(SLUG, 'Pizza Rewards & Loyalty Program | Sanpeggio’s Pizza', 'Sanpeggio’s Rewards: earn points with every dollar; every 80 points is $5 off at any store.');

export default async function Loyalty() {
  const site = await pageData(SLUG);
  const set: any = site.settings || {}, goal = Math.max(1, Math.round(+set.rewardPoints || 80)), off = '$' + String(+set.rewardOff > 0 ? +set.rewardOff : 5).replace(/\.0+$/, '');
  return (
    <Shell slug={SLUG} site={site}>
      <PageHero rows="Loyalty" kicker="Loyalty rewards" h1="Your favorite pizza *now comes with rewards!*"
        lede="Become a member of our exclusive Rewards program today and start earning points with every dollar you spend!"
        pills={<><a className="pill pill-cream" href={SIGNUP} rel="noopener">{t('Sign up')} <b></b></a><a className="pill pill-line" href={CHECK} rel="noopener">{t('Check rewards')}</a></>}
        imgs={[['assets/img/pages/loyalty-banner.webp', 'A pizza slice topped with gold coins'], ['assets/img/pages/loyalty-image.webp', 'The Sanpeggio’s chef mascot running with a slice among gold coins']]}
        badge={['game', 'Try the rewards game', `EARN POINTS • ${goal} POINTS = ${off} OFF • `]} short />
      <section className="s-loyal" id="game">
        <div className="wrap loyal-grid">
          <div className="loyal-copy rv">
            <p className="kicker">{t('How it works')}</p>
            <Jump as="h2">{t('80 points = *$5 off.*', markup(`${goal} points = *${off} off.*`))}</Jump>
            <p>{t('For every 80 points you collect, enjoy a $5 discount on your next purchase. Best of all, these rewards can be redeemed at any of our stores. Join us and let us show our gratitude for your loyalty!', markup(`For every ${goal} points you collect, enjoy a ${off} discount on your next purchase. Best of all, these rewards can be redeemed at any of our stores. Join us and let us show our gratitude for your loyalty!`))}</p>
            <p className="pills"><a className="pill pill-red" href={SIGNUP} rel="noopener">{t('Create a rewards account')} <b></b></a><a className="pill pill-ink" href={CHECK} rel="noopener">{t('Check rewards')}</a></p>
            <p className="mnote">{t('Sanpeggio’s Rewards App coming soon.')}</p>
          </div>
          <CoinGame prize="/assets/img/pages/loyalty-image.webp" goal={goal} off={off} />
        </div>
      </section>
    </Shell>
  );
}
