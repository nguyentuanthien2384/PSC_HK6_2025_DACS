import React, { useEffect, useState } from 'react';
import Slider from 'react-slick';
import HomeBanner from './HomeBanner';
import 'slick-carousel/slick/slick.css';
import 'slick-carousel/slick/slick-theme.css';

const reducedMotionQuery = '(prefers-reduced-motion: reduce)';
const canAnimate = motion => document.visibilityState !== 'hidden' && !motion?.matches;

export default function HomeCarousel({ banners }) {
    const [autoplay, setAutoplay] = useState(() => canAnimate(window.matchMedia?.(reducedMotionQuery)));
    useEffect(() => {
        const motion = window.matchMedia?.(reducedMotionQuery);
        const update = () => setAutoplay(canAnimate(motion));
        update();
        document.addEventListener('visibilitychange', update);
        motion?.addEventListener?.('change', update);
        return () => {
            document.removeEventListener('visibilitychange', update);
            motion?.removeEventListener?.('change', update);
        };
    }, []);

    return <Slider
        dots={false}
        infinite
        speed={500}
        slidesToShow={1}
        slidesToScroll={1}
        autoplaySpeed={4000}
        autoplay={autoplay}
        lazyLoad="ondemand"
        pauseOnFocus
        cssEase="ease"
    >
        {banners.map((banner, index) => <HomeBanner key={banner.id} image={banner.image} name={banner.name} priority={index === 0} />)}
    </Slider>;
}
