import * as migration_20261214_063214_awal from './20261214_063214_awal';
import * as migration_20261215_035526_layanan_garansi_jadwal from './20261215_035526_layanan_garansi_jadwal';

export const migrations = [
  {
    up: migration_20261214_063214_awal.up,
    down: migration_20261214_063214_awal.down,
    name: '20261214_063214_awal',
  },
  {
    up: migration_20261215_035526_layanan_garansi_jadwal.up,
    down: migration_20261215_035526_layanan_garansi_jadwal.down,
    name: '20261215_035526_layanan_garansi_jadwal'
  },
];
