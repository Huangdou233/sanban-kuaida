(function () {
  'use strict';

  const SBKD = (window.SBKD = window.SBKD || {});
  const G = SBKD.GROUND_Y;
  const B = SBKD.BOUNDS;
  const DT = 1 / 60;
  const TAU = Math.PI * 2;

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  function emptyInput() {
    return {
      left: false, right: false, jump: false, guard: false,
      light: false, heavy: false, skill: false, dash: false,
      near: false, far: false, downFar: false, guardSkill: false
    };
  }

  function boxesOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  /* ================================================================== */
  /*  FIGHTER                                                            */
  /* ================================================================== */

  class Fighter {
    constructor(char, id, x, facing, battle) {
      this.char = char;
      this.id = id;
      this.battle = battle;
      this.x = x;
      this.y = G;
      this.vx = 0;
      this.vy = 0;
      this.facing = facing;
      this.onGround = true;
      this.maxHp = char.maxHp;
      this.hp = this.maxHp;
      this.energy = 0;
      this.state = 'idle';
      this.stateFrame = 0;
      this.stateDur = 0;
      this.move = null;
      this.moveId = null;
      this.attackConnected = false;
      this.attackId = 0;
      this.hitTick = 0;
      this.hitIndex = 0;
      this.projectileSpawned = false;
      this.impactSpawned = false;
      this.justLanded = false;
      this.buffer = [];
      this.guardStun = 0;
      this.dashCooldown = 0;
      this.dashDir = 1;
      this.flash = 0;
      this.hitstun = 0;
      this.hitBy = -1;
      this.trail = [];
      this.trailTick = 0;
      this.cooldowns = { near: 0, far: 0, downFar: 0, guardSkill: 0 };
      this.gasGuard = 0;
      this.iceShell = 0;
      this.frozen = 0;
      this.frozenBy = -1;
      this.weaponOut = false;
      this.ultSinging = false;
    }

    reset(x, facing) {
      this.x = x;
      this.y = G;
      this.vx = 0;
      this.vy = 0;
      this.facing = facing;
      this.onGround = true;
      this.hp = this.maxHp;
      this.energy = 0;
      this.state = 'idle';
      this.stateFrame = 0;
      this.stateDur = 0;
      this.move = null;
      this.moveId = null;
      this.attackConnected = false;
      this.hitTick = 0;
      this.hitIndex = 0;
      this.projectileSpawned = false;
      this.impactSpawned = false;
      this.justLanded = false;
      this.buffer = [];
      this.guardStun = 0;
      this.dashCooldown = 0;
      this.flash = 0;
      this.hitstun = 0;
      this.hitBy = -1;
      this.trail = [];
      this.trailTick = 0;
      this.cooldowns = { near: 0, far: 0, downFar: 0, guardSkill: 0 };
      this.gasGuard = 0;
      this.iceShell = 0;
      this.frozen = 0;
      this.frozenBy = -1;
      this.weaponOut = false;
      this.ultSinging = false;
    }

    absorbInput(input) {
      if (!input) return;
      const add = (type, ttl) => {
        const old = this.buffer.find((b) => b.type === type);
        if (old) old.ttl = Math.max(old.ttl, ttl);
        else this.buffer.push({ type: type, ttl: ttl });
      };
      const moves = this.char.moves;
      if (input.light) add('light', 8);
      if (input.heavy) add('heavy', 8);
      if (input.skill) {
        if (!moves.skill || this.energy < moves.skill.cost) SBKD.Audio.sfx('deny');
        add('skill', 8);
      }
      if (input.near && moves.near1) {
        const chaining = this.state === 'attack' && /^near[1-5]$/.test(this.moveId || '');
        if (this.cooldowns.near > 0 && !chaining) SBKD.Audio.sfx('deny');
        add('near', chaining ? 10 : 8);
      }
      if (input.far && moves.far) {
        if (this.cooldowns.far > 0) SBKD.Audio.sfx('deny');
        add('far', 8);
      }
      if (input.downFar && moves.downFar) {
        if (this.cooldowns.downFar > 0) SBKD.Audio.sfx('deny');
        add('downFar', 8);
      }
      if (input.guardSkill && moves.guardSkill) {
        if (this.cooldowns.guardSkill > 0) SBKD.Audio.sfx('deny');
        add('guardSkill', 8);
      }
      if (input.jump) add('jump', 7);
      if (input.dash) add('dash', 8);
    }

    tickBuffers() {
      for (let i = this.buffer.length - 1; i >= 0; i--) {
        this.buffer[i].ttl--;
        if (this.buffer[i].ttl <= 0) this.buffer.splice(i, 1);
      }
    }

    hasBuffered(type) {
      return this.buffer.some((b) => b.type === type);
    }

    consume(type) {
      for (let i = this.buffer.length - 1; i >= 0; i--) {
        if (this.buffer[i].type === type) {
          this.buffer.splice(i, 1);
          return true;
        }
      }
      return false;
    }

    canUseInput(type, airborne) {
      if (type === 'light' || type === 'heavy') return true;
      if (airborne) return false;
      const moves = this.char.moves;
      if (type === 'skill') return !!moves.skill && this.energy >= moves.skill.cost;
      if (type === 'near') {
        const chaining = this.state === 'attack' && this.moveId && /^near[1-5]$/.test(this.moveId);
        return !!moves.near1 && (chaining || this.cooldowns.near <= 0);
      }
      if (type === 'far') return !!moves.far && this.cooldowns.far <= 0;
      if (type === 'downFar') return !!moves.downFar && this.cooldowns.downFar <= 0;
      if (type === 'guardSkill') return !!moves.guardSkill && this.cooldowns.guardSkill <= 0;
      return false;
    }

    pickAttack(airborne) {
      const allowed = airborne ? ['light', 'heavy'] : ['light', 'heavy', 'skill', 'near', 'far', 'downFar', 'guardSkill'];
      for (let i = this.buffer.length - 1; i >= 0; i--) {
        const t = this.buffer[i].type;
        if (allowed.indexOf(t) === -1) continue;
        if (!this.canUseInput(t, airborne)) continue;
        this.buffer.splice(i, 1);
        return t;
      }
      return null;
    }

    pickCancel(allowed) {
      const moves = this.char.moves;
      const nearChainNext = this.state === 'attack' && /^near[1-5]$/.test(this.moveId || '');
      for (let i = this.buffer.length - 1; i >= 0; i--) {
        const t = this.buffer[i].type;
        if (allowed.indexOf(t) === -1) continue;
        if (t === 'skill') {
          if (!moves.skill || this.energy < moves.skill.cost) continue;
        } else if (t === 'near') {
          if (!nearChainNext && (!moves.near1 || this.cooldowns.near > 0)) continue;
        } else if (t === 'far') {
          if (!moves.far || this.cooldowns.far > 0) continue;
        } else if (t === 'downFar') {
          if (!moves.downFar || this.cooldowns.downFar > 0) continue;
        } else if (t === 'guardSkill') {
          continue;
        }
        this.buffer.splice(i, 1);
        return t;
      }
      return null;
    }

    canStartMove(type, moveId) {
      const moves = this.char.moves;
      if (moveId === 'near1' && this.cooldowns.near > 0) return false;
      if (moveId === 'far' && this.cooldowns.far > 0) return false;
      if (moveId === 'downFar' && this.cooldowns.downFar > 0) return false;
      const m = moves[moveId];
      if (!m || m.isUltimate) return false;
      if (m.cost && this.energy < m.cost) return false;
      return true;
    }

    startAttack(type) {
      const moves = this.char.moves;
      if (type === 'skill' && moves.skill && moves.skill.isUltimate) return false;
      const air = !this.onGround && this.state !== 'dash';
      if (!air && this.frozen > 0) return false;
      let moveId;
      if (air) {
        if (type === 'light') moveId = 'airLight';
        else if (type === 'heavy') moveId = 'airHeavy';
        else return false;
      } else if (type === 'near') {
        const chainNum = /^near([1-5])$/.exec(this.state === 'attack' ? (this.moveId || '') : '') ;
        const nextId = chainNum ? 'near' + (parseInt(chainNum[1], 10) + 1) : 'near1';
        moveId = moves[nextId] ? nextId : 'near1';
      } else if (type === 'far') {
        moveId = 'far';
      } else if (type === 'downFar') {
        moveId = 'downFar';
      } else {
        moveId = type;
      }
      const m = moves[moveId];
      if (!this.canStartMove(type, moveId)) return false;
      if (moveId === 'near1') this.cooldowns.near = m.cd || 150;
      if (moveId === 'far') this.cooldowns.far = m.cd || 180;
      if (moveId === 'downFar') this.cooldowns.downFar = m.cd || 210;
      if (m.cost) this.energy -= m.cost;
      this.state = 'attack';
      this.stateFrame = 0;
      this.stateDur = m.startup + m.active + m.recovery;
      this.move = m;
      this.moveId = moveId;
      this.attackConnected = false;
      this.attackId++;
      this.hitTick = 0;
      this.hitIndex = 0;
      this.projectileSpawned = false;
      this.impactSpawned = false;
      this.guardStun = 0;
      if (this.onGround) this.vx = 0;
      if (m.swingSfx) SBKD.Audio.sfx(m.swingSfx);
      else if (m.startup >= 8) SBKD.Audio.sfx('swing');
      return true;
    }

    beginAction(type) {
      if (type === 'guardSkill') return this.startGuardSkill();
      if (type === 'skill') {
        const special = this.char.moves.skill;
        if (special && special.isUltimate) return this.battle.startUltimate(this);
      }
      return this.startAttack(type);
    }

    startGuardSkill() {
      const m = this.char.moves.guardSkill;
      if (!m || this.cooldowns.guardSkill > 0) return false;
      this.cooldowns.guardSkill = m.cd || 270;
      this.state = 'guardSkill';
      this.stateFrame = 0;
      this.stateDur = m.stateDur || 52;
      this.gasGuard = m.activeFrames || 28;
      this.iceShell = m.freezeOnBlock || 0;
      this.guardStun = 0;
      this.vx = 0;
      this.move = null;
      this.moveId = null;
      this.attackConnected = false;
      this.attackId++;
      this.buffer = [];
      SBKD.Audio.sfx(this.char.id === 'lixian' ? 'iceCast' : 'gasOn');
      return true;
    }

    startJump(dir) {
      this.vy = -this.char.jump;
      this.onGround = false;
      this.state = 'jump';
      this.stateFrame = 0;
      this.stateDur = 0;
      this.vx = dir ? dir * this.char.speed * 0.95 : this.vx * 0.35;
      SBKD.Audio.sfx('jump');
    }

    startDash(input) {
      let dir = 0;
      if (input && input.left) dir -= 1;
      if (input && input.right) dir += 1;
      if (dir === 0) dir = this.facing;
      this.state = 'dash';
      this.stateFrame = 0;
      this.stateDur = 10;
      this.dashDir = dir;
      this.vx = dir * Math.max(620, this.char.speed * 2.45);
      this.dashCooldown = 44;
      SBKD.Audio.sfx('dash');
    }

    integrate(dt) {
      if (!this.onGround) {
        this.vy += 2500 * dt;
        this.y += this.vy * dt;
        this.x += this.vx * dt;
        if (this.y >= G) {
          this.y = G;
          this.vy = 0;
          if (!this.onGround) {
            this.onGround = true;
            this.justLanded = true;
          }
        }
      } else {
        this.x += this.vx * dt;
      }
      this.x = clamp(this.x, B.left, B.right);
    }

    faceOpponent(opp) {
      if (!opp) return;
      if (opp.x >= this.x) this.facing = 1;
      else this.facing = -1;
    }

    update(input, opp, dt) {
      const inp = input || emptyInput();
      this.tickBuffers();
      if (this.flash > 0) this.flash--;
      if (this.dashCooldown > 0) this.dashCooldown--;
      if (this.cooldowns) {
        if (this.cooldowns.near > 0) this.cooldowns.near--;
        if (this.cooldowns.far > 0) this.cooldowns.far--;
        if (this.cooldowns.downFar > 0) this.cooldowns.downFar--;
        if (this.cooldowns.guardSkill > 0) this.cooldowns.guardSkill--;
      }
      this.justLanded = false;
      if (this.frozen > 0) {
        this.frozen--;
        this.vx *= 0.7;
        if (this.onGround) this.x = clamp(this.x + this.vx * dt, B.left, B.right);
        else this.integrate(dt);
        this.state = 'hit';
        this.stateFrame = 0;
        this.stateDur = Math.max(1, this.frozen);
        if (this.frozen <= 0) {
          this.frozenBy = -1;
          this.state = this.onGround ? 'idle' : 'jump';
          this.stateFrame = 0;
          this.stateDur = 0;
          this.vx = 0;
        }
        this._updateTrail();
        return;
      }

      if (this.state === 'ko') this._updateKo(dt);
      else if (this.state === 'hit') this._updateHit(dt);
      else if (this.state === 'guard') this._updateGuard(inp, opp, dt);
      else if (this.state === 'guardSkill') this._updateGuardSkill(inp, opp, dt);
      else if (this.state === 'dash') this._updateDash(inp, opp, dt);
      else if (this.state === 'attack') this._updateAttack(inp, opp, dt);
      else this._updateFree(inp, opp, dt);

      this._updateTrail();
    }

    _updateFree(input, opp, dt) {
      this.faceOpponent(opp);
      const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);

      if (this.onGround) {
        const type = this.pickAttack(false);
        if (type) {
          if (this.beginAction(type)) return;
        }
        if (this.hasBuffered('jump')) {
          this.consume('jump');
          this.startJump(dir);
          return;
        }
        if (input.guard) {
          this.state = 'guard';
          this.stateFrame = 0;
          this.stateDur = 0;
          this.guardStun = 0;
          this.vx = 0;
          return;
        }
        if (this.dashCooldown <= 0 && this.hasBuffered('dash')) {
          this.consume('dash');
          this.startDash(input);
          return;
        }
        if (dir !== 0) {
          this.state = 'run';
          this.vx = dir * this.char.speed * (dir === this.facing ? 1 : 0.84);
        } else {
          this.state = 'idle';
          this.vx = 0;
        }
        this.x += this.vx * dt;
        this.x = clamp(this.x, B.left, B.right);
        this.stateFrame++;
        return;
      }

      // airborne free state
      const type = this.pickAttack(true);
      if (type) {
        if (this.beginAction(type)) return;
      }
      if (dir !== 0) {
        this.vx = clamp(this.vx + dir * 1500 * dt, -this.char.speed * 1.2, this.char.speed * 1.2);
      }
      this.integrate(dt);
      if (this.onGround) {
        this.state = 'idle';
        this.stateFrame = 0;
        this.vx *= 0.25;
        this.vy = 0;
      }
    }

    _updateGuard(input, opp, dt) {
      this.faceOpponent(opp);
      if (this.guardStun > 0) this.guardStun--;
      if (this.guardStun <= 0) {
        const type = this.pickAttack(false);
        if (type) {
          if (this.beginAction(type)) return;
        }
      }
      this.vx *= 0.8;
      this.x = clamp(this.x + this.vx * dt, B.left, B.right);
      if (this.guardStun <= 0 && !input.guard) {
        this.state = 'idle';
        this.stateFrame = 0;
        this.vx = 0;
        return;
      }
      this.stateFrame++;
    }

    _updateGuardSkill(input, opp, dt) {
      this.faceOpponent(opp);
      this.stateFrame++;
      if (this.gasGuard > 0) this.gasGuard--;
      if (this.iceShell > 0) this.iceShell--;
      this.vx *= 0.82;
      this.x = clamp(this.x + this.vx * dt, B.left, B.right);
      if (this.stateFrame >= this.stateDur) {
        this.state = 'idle';
        this.stateFrame = 0;
        this.stateDur = 0;
        this.gasGuard = 0;
        this.iceShell = 0;
        if (input.guard && this.onGround) {
          this.state = 'guard';
          this.guardStun = 0;
        }
      }
    }

    _updateDash(input, opp, dt) {
      this.stateFrame++;
      if (this.stateFrame >= 6) {
        const type = this.pickAttack(false);
        if (type) {
          if (this.beginAction(type)) return;
        }
      }
      if (this.stateFrame >= this.stateDur || !this.onGround) {
        this.state = 'idle';
        this.stateFrame = 0;
        this.vx *= 0.3;
        return;
      }
      this.vx = this.dashDir * Math.max(620, this.char.speed * 2.45) * (1 - (this.stateFrame / this.stateDur) * 0.35);
      this.x += this.vx * dt;
      this.x = clamp(this.x, B.left, B.right);
    }

    _updateAttack(input, opp, dt) {
      const m = this.move;
      if (!m) {
        this.state = 'idle';
        return;
      }
      this.stateFrame++;
      const f = this.stateFrame;
      if (this.hitTick > 0 && this.hitTick < 900) this.hitTick--;

      if (this.onGround) {
        if (m.lunge && f >= m.lunge.start && f < m.lunge.start + m.lunge.duration) {
          this.vx = this.facing * m.lunge.speed;
        } else {
          this.vx *= 0.58;
        }
      }

      const liNearCancel = this.char.id === 'lixian' && /^near[1-5]$/.test(this.moveId || '');
      if ((this.attackConnected || liNearCancel) && m.cancel && m.cancel.length && f >= m.startup + m.active) {
        const next = this.pickCancel(m.cancel);
        if (next) {
          if (this.beginAction(next)) return;
        }
      }

      const total = m.startup + m.active + m.recovery;
      if (f >= total) {
        this.state = 'idle';
        this.stateFrame = 0;
        this.stateDur = 0;
        this.move = null;
        this.moveId = null;
        this.vx *= 0.3;
        if (input.guard && this.onGround) {
          this.state = 'guard';
          this.guardStun = 0;
          this.vx = 0;
        }
        return;
      }

      if (this.onGround) {
        this.x += this.vx * dt;
        this.x = clamp(this.x, B.left, B.right);
      } else {
        this.integrate(dt);
        if (this.onGround) {
          this.state = 'idle';
          this.stateFrame = 0;
          this.stateDur = 0;
          this.move = null;
          this.moveId = null;
          this.vx = 0;
        }
      }
    }

    _updateHit(dt) {
      this.stateFrame++;
      if (this.onGround) {
        this.vx *= 0.84;
        this.x += this.vx * dt;
        this.x = clamp(this.x, B.left, B.right);
        if (Math.abs(this.vx) < 8) this.vx = 0;
      } else {
        this.integrate(dt);
        if (this.onGround) this.vx *= 0.62;
      }
      if (this.stateFrame >= this.stateDur) {
        this.stateFrame = 0;
        this.stateDur = 0;
        this.hitstun = 0;
        if (this.onGround) {
          this.state = 'idle';
          this.vx *= 0.25;
        } else {
          this.state = 'jump';
        }
      }
    }

    _updateKo(dt) {
      this.stateFrame++;
      if (!this.onGround) this.integrate(dt);
      else {
        this.vx *= 0.88;
        this.x = clamp(this.x + this.vx * dt, B.left, B.right);
      }
    }

    forceIdle() {
      this.buffer = [];
      this.guardStun = 0;
      this.gasGuard = 0;
      this.iceShell = 0;
      this.frozen = 0;
      this.frozenBy = -1;
      this.weaponOut = false;
      this.ultSinging = false;
      this.move = null;
      this.moveId = null;
      this.stateFrame = 0;
      this.stateDur = 0;
      this.vx = 0;
      if (this.state !== 'ko') {
        this.state = this.onGround ? 'idle' : 'jump';
      }
      this.trail = [];
    }

    _updateTrail() {
      for (let i = this.trail.length - 1; i >= 0; i--) {
        this.trail[i].life--;
        if (this.trail[i].life <= 0) this.trail.splice(i, 1);
      }
      const m = this.move;
      const activeSkill = this.state === 'attack' && m && m.cost && this.stateFrame <= m.startup + m.active;
      if (this.state === 'dash' || activeSkill) {
        this.trailTick++;
        if (this.trailTick % 2 === 0 && this.trail.length < 8) {
          this.trail.push({
            char: this.char, x: this.x, y: this.y, facing: this.facing, state: this.state,
            stateFrame: this.stateFrame, stateDur: this.stateDur, move: this.move, moveId: this.moveId,
            vy: this.vy, onGround: this.onGround, flash: 0, weaponOut: this.weaponOut,
            gasGuard: 0, iceShell: 0, frozen: 0, ultSinging: false, life: 12, maxLife: 12
          });
        }
      } else {
        this.trailTick = 0;
      }
    }
  }

  /* ================================================================== */
  /*  AI                                                                 */
  /* ================================================================== */

  class AIController {
    constructor(battle, id, difficulty) {
      this.battle = battle;
      this.id = id;
      this.cfg = SBKD.DIFFICULTIES[difficulty] || SBKD.DIFFICULTIES.normal;
      this.attackCooldown = 30;
      this.skillCooldown = 40;
      this.dashCooldown = 60;
      this.jumpCooldown = 90;
      this.guardFrames = 0;
      this.blockPlan = null;
      this.reactedAttackId = -1;
      this.reactedProjectileUid = -1;
      this.comboIntent = false;
      this.skillIntent = false;
      this.gasPlan = 0;
    }

    reset() {
      this.attackCooldown = 36;
      this.skillCooldown = 40;
      this.dashCooldown = 70;
      this.jumpCooldown = 100;
      this.guardFrames = 0;
      this.blockPlan = null;
      this.reactedAttackId = -1;
      this.reactedProjectileUid = -1;
      this.comboIntent = false;
      this.skillIntent = false;
      this.gasPlan = 0;
    }

    think() {
      const out = emptyInput();
      const b = this.battle;
      const me = b.fighters[this.id];
      const opp = b.fighters[1 - this.id];
      const cfg = this.cfg;
      if (b.phase !== 'fight' || !me || !opp || me.state === 'ko' || opp.state === 'ko') return out;

      const dist = Math.abs(opp.x - me.x);
      const towardKey = opp.x >= me.x ? 'right' : 'left';
      const awayKey = towardKey === 'right' ? 'left' : 'right';
      const towardDir = towardKey === 'right' ? 1 : -1;
      const moves = me.char.moves;
      const nearReady = !!(moves.near1 && me.cooldowns && me.cooldowns.near <= 0);
      const farReady = !!(moves.far && me.cooldowns && me.cooldowns.far <= 0);
      const downFarReady = !!(moves.downFar && me.cooldowns && me.cooldowns.downFar <= 0);
      const gasReady = !!(moves.guardSkill && me.cooldowns && me.cooldowns.guardSkill <= 0);

      if (this.attackCooldown > 0) this.attackCooldown--;
      if (this.skillCooldown > 0) this.skillCooldown--;
      if (this.dashCooldown > 0) this.dashCooldown--;
      if (this.jumpCooldown > 0) this.jumpCooldown--;

      // win飞: wait a beat, then answer the opponent's attack with mysterious gas
      if (this.gasPlan > 0) {
        this.gasPlan--;
        if (this.gasPlan <= 0) {
          this.gasPlan = 0;
          if (gasReady && me.onGround && me.state !== 'attack' && me.state !== 'hit' && me.state !== 'jump') {
            out.guardSkill = true;
          }
        }
        return out;
      }

      // already committed to guarding
      if (this.guardFrames > 0) {
        this.guardFrames--;
        out.guard = true;
        return out;
      }

      // finish a scheduled block reaction
      if (this.blockPlan) {
        this.blockPlan.delay--;
        if (this.blockPlan.delay <= 0) {
          this.guardFrames = this.blockPlan.hold;
          this.blockPlan = null;
        }
      }

      // react to a newly started opponent attack
      if (opp.state === 'attack' && opp.move && this.reactedAttackId !== opp.attackId) {
        this.reactedAttackId = opp.attackId;
        const m = opp.move;
        const reach = m.projectile ? 760 : 185;
        if (dist <= reach) {
          let chance = cfg.block;
          if (m.cost) chance = Math.min(0.96, chance + 0.06);
          if (Math.random() < chance) {
            const delay = m.projectile
              ? Math.max(0, Math.round(cfg.thinkDelay * 0.2) - 1)
              : Math.max(0, Math.round(cfg.thinkDelay * 0.25) - 1);
            const hold = Math.max(14, (m.startup + m.active + m.recovery - opp.stateFrame) + 7);
            const canGas = gasReady && me.onGround && me.state !== 'attack' && me.state !== 'hit' && me.state !== 'jump';
            if (canGas && dist < 190 && !m.projectile && Math.random() < 0.28 + cfg.block * 0.3) {
              this.gasPlan = Math.max(1, delay + 1);
            } else if (delay <= 0) {
              this.guardFrames = hold;
            } else {
              this.blockPlan = { delay: delay, hold: hold };
            }
          }
        }
      }

      // react to an already travelling projectile
      for (let i = 0; i < b.projectiles.length; i++) {
        const p = b.projectiles[i];
        if (p.owner === me || p.uid === this.reactedProjectileUid) continue;
        const ahead = (me.x - p.x) * p.dir > 0;
        if (ahead && Math.abs(me.x - p.x) < 360) {
          this.reactedProjectileUid = p.uid;
          if (Math.random() < Math.min(0.95, cfg.block + 0.1)) {
            this.guardFrames = 25;
          }
        }
      }

      if (this.guardFrames > 0) {
        this.guardFrames--;
        out.guard = true;
        return out;
      }

      // follow-up while attacking
      if (me.state === 'attack' && me.move) {
        const m = me.move;
        if (/^near[1-5]$/.test(me.moveId || '') && moves['near' + (parseInt(me.moveId.slice(4), 10) + 1)] && me.attackConnected && this.comboIntent) {
          out.near = true;
          return out;
        }
        if (me.attackConnected && this.comboIntent && m.cancel && m.cancel.length) {
          const canSkill = this.skillIntent && me.energy >= me.char.moves.skill.cost && m.cancel.indexOf('skill') !== -1;
          if (m.anim === 'light') {
            if (canSkill) out.skill = true;
            else if (m.cancel.indexOf('heavy') !== -1) out.heavy = true;
          } else if (m.anim === 'heavy') {
            if (canSkill) out.skill = true;
          }
        }
        return out;
      }

      if (me.state === 'hit' || me.state === 'guard' || me.state === 'dash') {
        if (me.state === 'guard' && me.guardStun <= 0) {
          // guardFrame timer expired on a previous tick; next tick will be free
        }
        return out;
      }

      if (me.state === 'jump') {
        if (!me.onGround && me.vy > 0 && dist < 170 && this.jumpCooldown <= 0 && Math.random() < 0.025 + cfg.aggression * 0.02) {
          if (Math.random() < 0.58) out.light = true;
          else out.heavy = true;
          this.jumpCooldown = 60;
        }
        return out;
      }

      // AI is free to choose a new action
      const range = me.char.ai.range;
      const meleeRange = me.char.ai.zoner ? 108 : range;
      const close = dist <= meleeRange + 15;
      const oppRecovering = opp.state === 'attack' && opp.move && opp.stateFrame >= opp.move.startup + opp.move.active;
      const oppWhiff = opp.state === 'attack' && opp.move && !opp.attackConnected && opp.stateFrame >= opp.move.startup + opp.move.active;
      const canSkill = me.energy >= me.char.moves.skill.cost && this.skillCooldown <= 0;
      const cornered = (awayKey === 'left' && me.x < 130) || (awayKey === 'right' && me.x > 1150);

      let want = null;

      if (this.attackCooldown <= 0) {
        if (oppRecovering && close && Math.random() < 0.25 + cfg.punish * 0.7) {
          if (canSkill && Math.random() < 0.35 + cfg.skill * 0.25) want = 'skill';
          else if (oppWhiff || Math.random() < 0.6) want = Math.random() < 0.62 ? 'light' : 'heavy';
        } else if (!opp.onGround && opp.y < G - 34 && dist < 150 && this.attackCooldown <= 0 && Math.random() < 0.25 + cfg.antiAir * 0.65) {
          want = 'heavy';
        } else if (close && Math.random() < 0.26 + cfg.aggression * 0.74) {
          const r = Math.random();
          if (canSkill && r < 0.08 + cfg.skill * 0.22) want = 'skill';
          else if (nearReady && r < 0.1 + cfg.skill * 0.22 + 0.22) want = 'near';
          else if (r < 0.72) want = 'light';
          else want = 'heavy';
        } else if (farReady && dist > 160 && dist < 780 && Math.random() < 0.1 + cfg.aggression * 0.24) {
          want = (downFarReady && Math.random() < 0.4) ? 'downFar' : 'far';
        } else if (downFarReady && dist > 220 && dist < 760 && Math.random() < 0.08 + cfg.aggression * 0.16) {
          want = 'downFar';
        } else if (me.char.ai.zoner && dist > 170 && dist < 800 && canSkill && Math.random() < 0.2 + cfg.skill * 0.35) {
          want = 'skill';
        }
      }

      if (want) {
        out[want] = true;
        this.comboIntent = Math.random() < cfg.combo || want === 'near';
        this.skillIntent = Math.random() < cfg.skill;
        const base = cfg.thinkDelay;
        this.attackCooldown = base + 3 + Math.floor(Math.random() * (base + 5));
        if (want === 'skill') this.skillCooldown = 70 + Math.floor(Math.random() * 55);
        if (want === 'downFar') this.downFarIntent = true;
        if (want === 'heavy') this.attackCooldown += 8;
        return out;
      }

      // movement
      if (me.char.ai.zoner) {
        if (canSkill && dist > 150) {
          // hold a comfortable casting distance while the lightning is ready
          if (dist > 300) out[towardKey] = true;
          else if (dist < 180 && !cornered) out[awayKey] = true;
        } else if (dist > 105) {
          // no meter yet: walk in and fight for energy with normals
          out[towardKey] = true;
        } else if (dist < 45 && !cornered) {
          out[awayKey] = true;
        }
      } else {
        if (dist > range - 6) {
          out[towardKey] = true;
        } else if (dist < 42 && Math.random() < 0.5) {
          out[awayKey] = true;
        } else if (dist <= range - 6 && this.attackCooldown > 10) {
          // step in behind the cooldown window
          if (dist > 72) out[towardKey] = true;
        }
      }

      // dash in
      if (this.dashCooldown <= 0 && me.onGround && dist > 215 && dist < 650 && Math.random() < 0.012 + cfg.dash * 0.035) {
        out[towardKey] = true;
        out.dash = true;
        this.dashCooldown = 68 + Math.floor(Math.random() * 55);
        return out;
      }

      // occasional jump-in
      if (this.jumpCooldown <= 0 && me.onGround && dist > 150 && dist < 520 && Math.random() < 0.0025 + cfg.aggression * 0.004) {
        out[towardKey] = true;
        out.jump = true;
        this.jumpCooldown = 110 + Math.floor(Math.random() * 80);
        return out;
      }

      return out;
    }
  }

  /* ================================================================== */
  /*  BATTLE                                                             */
  /* ================================================================== */

  class Battle {
    constructor(opts) {
      opts = opts || {};
      this.onEvent = opts.onEvent || function () {};
      this.mode = opts.mode || 'pvp';
      this.difficulty = opts.difficulty || 'normal';
      this.p1Char = SBKD.CHARACTERS[opts.p1 || 'lin'];
      this.p2Char = SBKD.CHARACTERS[opts.p2 || 'su'];
      this.fighters = [
        new Fighter(this.p1Char, 0, 404, 1, this),
        new Fighter(this.p2Char, 1, 874, -1, this)
      ];
      this.projectiles = [];
      this.particles = [];
      this.projectileUid = 0;
      this.round = 1;
      this.wins = [0, 0];
      this.roundWinner = -1;
      this.matchWinner = -1;
      this.koReason = '';
      this.phase = 'idle';
      this.phaseTimer = 0;
      this.roundEndTimer = 0;
      this.timeLeft = SBKD.ROUND_TIME;
      this.freezeFrames = 0;
      this.shake = 0;
      this.flash = 0;
      this.flashColor = '#ffffff';
      this.animTime = 0;
      this._frame = 0;
      this.combos = [
        { count: 0, timer: 0 },
        { count: 0, timer: 0 }
      ];
      this.ai = new AIController(this, 1, this.difficulty);
      this._blank = emptyInput();
      this.ult = null;
    }

    emit(type, payload) {
      try {
        this.onEvent(type, payload || {});
      } catch (err) {
        if (window.console && console.error) console.error(err);
      }
    }

    start() {
      this.wins = [0, 0];
      this.round = 1;
      this.matchWinner = -1;
      this.roundWinner = -1;
      this._resetRound(1);
    }

    _resetRound(round) {
      this.round = round;
      this.phase = 'intro';
      this.phaseTimer = 100;
      this.roundEndTimer = 0;
      this.timeLeft = SBKD.ROUND_TIME;
      this.freezeFrames = 0;
      this.shake = 0;
      this.flash = 0;
      this.projectiles = [];
      this.particles = [];
      this.combos = [{ count: 0, timer: 0 }, { count: 0, timer: 0 }];
      this.roundWinner = -1;
      this.koReason = '';
      this.ult = null;
      this.fighters[0].reset(404, 1);
      this.fighters[1].reset(874, -1);
      this.ai.reset();
      this.emit('roundStart', { round: round, wins: this.wins.slice() });
    }

    update(inputs) {
      const dt = DT;
      this._frame++;
      this.animTime += dt;
      const in0 = (inputs && inputs[0]) || this._blank;
      const in1 = (inputs && inputs[1]) || this._blank;

      if (this.phase === 'fight') {
        this.fighters[0].absorbInput(in0);
        this.fighters[1].absorbInput(in1);
      }

      if (this.freezeFrames > 0) {
        this.freezeFrames--;
        return;
      }

      this._updateParticles();
      this.shake *= 0.86;
      if (this.shake < 0.15) this.shake = 0;
      this.flash = Math.max(0, this.flash - 0.055);

      if (this.phase === 'intro') {
        this._updateIntro();
      } else if (this.phase === 'fight') {
        this._updateFight(in0, in1);
      } else if (this.phase === 'ult') {
        this._updateUltimate();
      } else if (this.phase === 'roundEnd') {
        this._updateRoundEnd();
      } else if (this.phase === 'matchEnd') {
        this._updateMatchEnd();
      }

      this._updateCombos();
    }

    _updateIntro() {
      const a = this.fighters[0];
      const b = this.fighters[1];
      a.update(this._blank, b, DT);
      b.update(this._blank, a, DT);
      this.phaseTimer--;
      if (this.phaseTimer <= 0) {
        this.phase = 'fight';
        this.timeLeft = SBKD.ROUND_TIME;
        this.emit('fightStart', { round: this.round });
      }
    }

    _updateFight(input0, input1) {
      const a = this.fighters[0];
      const b = this.fighters[1];
      a.update(input0, b, DT);
      if (this.phase !== 'fight') return;
      b.update(input1, a, DT);
      if (this.phase !== 'fight') return;
      this._handleFighterEvents();
      this._updateProjectiles();
      if (this.phase === 'fight') this._resolveMelee();
      if (this.phase === 'fight') this._resolvePushbox();
      this.timeLeft = Math.max(0, this.timeLeft - DT);

      if (this.phase === 'fight' && this.timeLeft <= 0) {
        const ra = a.hp / a.maxHp;
        const rb = b.hp / b.maxHp;
        if (Math.abs(ra - rb) < 0.0005) this._endRound(-1, 'time');
        else this._endRound(ra > rb ? 0 : 1, 'time');
      }
    }

    /* ------------------------- WINFEI ULTIMATE ------------------------ */

    startUltimate(fighter) {
      if (this.phase !== 'fight') return false;
      const m = fighter.char.moves.skill;
      if (!m || !m.isUltimate) return false;
      if (fighter.energy < m.cost) return false;
      if (!fighter.onGround) return false;
      const opp = this.fighters[1 - fighter.id];
      if (!opp || opp.state === 'ko') return false;

      const liUlt = !!m.isLiUlt;
      const activeMove = m;
      const totalDur = liUlt ? activeMove.duration * 2 : activeMove.duration;

      fighter.energy = Math.max(0, fighter.energy - activeMove.cost);
      this.projectiles = [];
      this.freezeFrames = 0;
      this.ult = {
        attackerId: fighter.id, defenderId: opp.id, time: 0, duration: totalDur,
        nextHit: 0, noteTimer: 0, finalDone: false,
        liUlt: liUlt, activeMove: activeMove, stage: 0
      };
      this.phase = 'ult';
      this.combos = [{ count: 0, timer: 0 }, { count: 0, timer: 0 }];
      this.combos[fighter.id] = { count: 0, timer: 1300 };
      this.shake = Math.max(this.shake, 8);
      this.flash = Math.max(this.flash, 0.25);
      this.flashColor = fighter.char.colors.aura2 || '#fff4df';

      const lock = (f) => {
        f.buffer = [];
        f.guardStun = 0;
        f.gasGuard = 0;
        f.iceShell = 0;
        f.frozen = 0;
        f.frozenBy = -1;
        f.weaponOut = false;
        f.vx = 0;
        f.vy = 0;
        f.y = G;
        f.onGround = true;
        f.stateFrame = 0;
        f.stateDur = 0;
        f.attackConnected = false;
        f.move = null;
        f.moveId = null;
        f.onGround = true;
      };
      lock(fighter);
      lock(opp);
      fighter.state = 'idle';
      fighter.ultSinging = !liUlt;
      opp.state = 'hit';
      opp.stateDur = 999;
      opp.hitBy = fighter.id;
      opp.ultSinging = false;
      fighter.faceOpponent(opp);
      opp.faceOpponent(fighter);

      this.emit('ultStart', {
        attackerId: fighter.id,
        charId: fighter.char.id,
        name: fighter.char.name,
        title: activeMove.title || activeMove.name,
        subtitle: fighter.char.name + (liUlt ? ' · 冰火双绝' : ' · 主唱'),
        audio: activeMove.audio,
        audioVolume: activeMove.audioVolume || 0.82,
        duration: totalDur,
        lyrics: (activeMove.lyrics || []).map((l) => Object.assign({}, l)),
        colors: {
          aura: fighter.char.colors.aura,
          aura2: fighter.char.colors.aura2,
          accent: fighter.char.colors.accent,
          accent2: fighter.char.colors.accent2
        }
      });
      if (liUlt) this._spawnLiUltStage(fighter, opp, 0);
      else this._spawnUltStartEffects(fighter, opp);
      return true;
    }

    _spawnUltStartEffects(fighter, opp) {
      const col = fighter.char.colors;
      const palette = [col.note || '#ffe27a', col.accent2 || '#ff5b8a', col.accent || '#ffd23f', col.scent || '#8df5dd'];
      this._spawnRing(fighter.x, fighter.y - 92, { size: 26, grow: 270, color: col.aura, lineWidth: 8, life: 36, glow: true });
      this._spawnRing(fighter.x, fighter.y - 92, { size: 12, grow: 170, color: col.aura2, lineWidth: 4, life: 28, glow: true });
      this._spawnGlow(fighter.x, fighter.y - 100, col.aura, 165, 30, 0.72);
      this._spawnNotes(fighter.x + rand(-30, 30), fighter.y - 155, 12, palette, 0, 270);
      this._spawnNotes(opp.x, opp.y - 120, 6, palette, 0, 170);
      this._spawnSparks(fighter.x, fighter.y - 100, 16, col.aura, 420, 1.0);
    }

    _updateUltimate() {
      const u = this.ult;
      if (!u) {
        this.phase = 'fight';
        return;
      }
      if (u.liUlt) { this._updateLiUltimate(); return; }
      const attacker = this.fighters[u.attackerId];
      const defender = this.fighters[u.defenderId];
      const m = attacker.char.moves.skill;
      u.time += DT;
      attacker.state = 'idle';
      attacker.stateFrame = 0;
      attacker.stateDur = 0;
      attacker.ultSinging = true;
      attacker.vx = 0;
      defender.state = 'hit';
      defender.stateFrame = this._frame % 4;
      defender.stateDur = 24;
      defender.hitBy = attacker.id;

      // drifting music notes through the scene
      u.noteTimer--;
      if (u.noteTimer <= 0) {
        u.noteTimer = 13;
        const col = attacker.char.colors;
        const palette = [col.note || '#ffe27a', col.accent2 || '#ff5b8a', col.accent || '#ffd23f', col.scent || '#8df5dd'];
        this._spawnNotes(rand(90, 1190), rand(360, 530), 1, palette, rand(-1, 1), 150);
      }

      const paletteCol = attacker.char.colors;
      while (u.nextHit < m.hits.length && u.time >= m.hits[u.nextHit].time) {
        const hit = m.hits[u.nextHit];
        u.nextHit++;
        this._ultTick(attacker, defender, hit, paletteCol);
        if (this.phase !== 'ult') return;
      }

      if (!u.finalDone && u.time >= m.finalTime) {
        u.finalDone = true;
        this._ultFinal(attacker, defender, m);
      }
    }

    /* --------------------------- LIXIAN ULTIMATE ------------------------ */
    _liUltMove(stage) {
      const c = this.fighters[this.ult.attackerId].char.moves;
      return stage === 0 ? c.skill : (c.skillAlt || c.skill);
    }

    _spawnLiUltStage(fighter, opp, stage) {
      const move = this._liUltMove(stage);
      const fire = move.ultKind === 'fire';
      const col = fighter.char.colors;
      this.emit('liUltStage', {
        title: move.title, banner: move.banner, stage: stage,
        audio: move.audio, audioVolume: move.audioVolume || 0.86,
        duration: move.duration
      });
      this.flash = Math.max(this.flash, 0.28);
      this.flashColor = fire ? col.fireLight : col.ice;
      this.shake = Math.max(this.shake, 12);
      const ox = fire ? fighter.x + fighter.facing * 130 : opp.x;
      const oy = fire ? fighter.y - 125 : fighter.y - 260;
      this._spawnGlow(ox, oy, fire ? col.fire : col.water, 210, 28, 0.8);
      this._spawnRing(ox, oy, { size: 26, grow: 330, color: fire ? col.fire : col.ice, lineWidth: 9, life: 32, glow: true });
    }

    _updateLiUltimate() {
      const u = this.ult;
      const attacker = this.fighters[u.attackerId];
      const defender = this.fighters[u.defenderId];
      const stage = u.time < this._liUltMove(0).duration ? 0 : 1;
      if (stage !== u.stage) {
        u.stage = stage;
        u.nextHit = 0;
        u.finalDone = false;
        this._spawnLiUltStage(attacker, defender, stage);
      }
      const m = this._liUltMove(stage);
      const localT = u.time - (stage === 1 ? this._liUltMove(0).duration : 0);
      u.time += DT;
      attacker.state = 'idle';
      attacker.stateFrame = 0;
      attacker.stateDur = 0;
      attacker.ultSinging = false;
      attacker.vx = 0;
      defender.state = 'hit';
      defender.stateFrame = this._frame % 4;
      defender.stateDur = 24;
      defender.hitBy = attacker.id;

      const fire = m.ultKind === 'fire';
      const col = attacker.char.colors;
      if (this._frame % 2 === 0) {
        if (fire) {
          this._spawnEmbers(rand(100, 1180), rand(240, 560), 3, col.fire, attacker.facing);
          if (this._frame % 6 === 0) this._spawnScentPuff(rand(100, 1180), rand(240, 540), col, 0.45);
        } else {
          this._spawnBolts(rand(100, 1180), rand(150, 520), 2, col.ice, 45, 12);
          if (this._frame % 6 === 0) this._spawnRain(rand(100, 1180), rand(80, 300), col.water, 6);
        }
      }

      while (u.nextHit < m.hits.length && localT >= m.hits[u.nextHit].time) {
        const hit = m.hits[u.nextHit];
        u.nextHit++;
        this._liUltTick(attacker, defender, hit, col, fire);
        if (this.phase !== 'ult') return;
      }
      if (!u.finalDone && localT >= m.finalTime) {
        u.finalDone = true;
        this._liUltFinal(attacker, defender, m, fire);
      }
    }

    _liUltTick(attacker, defender, hit, col, fire) {
      let damage = hit.damage || 0;
      if (defender.hp > 1) damage = Math.min(damage, defender.hp - 1);
      else damage = 0;
      if (damage > 0) {
        defender.hp = Math.max(1, defender.hp - damage);
        defender.energy = Math.min(100, defender.energy + damage * 0.06);
      }
      defender.flash = 5;
      this.combos[attacker.id].count++;
      this.combos[attacker.id].timer = 1300;
      const ix = rand(140, 1140);
      const iy = defender.y - rand(40, 150);
      this.shake = Math.max(this.shake, 5 + damage * 0.25);
      if (fire) {
        this._spawnEmbers(ix, iy, 12, col.fire, attacker.facing);
        this._spawnGlow(ix, iy, col.fireLight, 110, 18, 0.7);
        this._spawnRing(ix, iy, { size: 20, grow: 170, color: col.fire, lineWidth: 7, life: 24, glow: true });
        this._spawnSparks(ix, iy, 10, col.fireLight, 420, 1.0);
      } else {
        this._spawnRain(ix, iy - 180, col.water, 7);
        this._spawnBolts(ix, iy, 6, col.ice, 65, 14);
        this._spawnRing(ix, iy, { size: 20, grow: 150, color: col.ice, lineWidth: 6, life: 22, glow: true });
        this._spawnGlow(ix, iy, col.thunder, 105, 18, 0.65);
      }
    }

    _liUltFinal(attacker, defender, m, fire) {
      if (!this.ult) return;
      attacker.ultSinging = false;
      defender.ultSinging = false;
      defender.state = 'hit';
      defender.stateFrame = 0;
      defender.stateDur = 999;
      defender.hitBy = attacker.id;
      const col = attacker.char.colors;
      this.shake = Math.max(this.shake, 22);
      this.flash = Math.max(this.flash, 0.48);
      this.flashColor = fire ? col.fireLight : '#d4f4ff';
      for (let i = 0; i < 7; i++) {
        const x = 120 + i * 175;
        if (fire) this._spawnEmbers(x, rand(220, 540), 14, col.fire, attacker.facing);
        else { this._spawnRain(x, 90, col.water, 10); this._spawnBolts(x, rand(200, 500), 4, col.ice, 60, 16); }
      }
      this._spawnRing(defender.x, defender.y - 110, { size: 32, grow: 420, color: fire ? col.fire : col.ice, lineWidth: 12, life: 38, glow: true });
      this._spawnGlow(defender.x, defender.y - 110, fire ? col.fire : col.iceLight, 230, 30, 0.85);
      const finalMove = {
        name: m.name + ' · 终', anim: 'l_ultfinal',
        damage: m.finalDamage, hitstun: m.finalHitstun, blockstun: 0, hitstop: m.finalHitstop,
        knockback: m.finalKnockback, launch: m.finalLaunch, meterGain: 0,
        sfxHit: 'hitSkill', spark: fire ? 'fire' : 'electric', cost: 1
      };
      const isLast = this.ult.stage === 1;
      this._applyHit(attacker, defender, finalMove, {
        isUltFinal: true, isLiUlt: true, dir: attacker.facing, hitX: defender.x, hitY: defender.y - 112
      });
      if (isLast) this._finishUlt(attacker, defender);
    }

    _ultTick(attacker, defender, hit, col) {
      let damage = hit.damage || 0;
      if (defender.hp > 1) damage = Math.min(damage, defender.hp - 1);
      else damage = 0;
      if (damage > 0) {
        defender.hp = Math.max(1, defender.hp - damage);
        defender.energy = Math.min(100, defender.energy + damage * 0.06);
      }
      defender.flash = 5;
      const combo = this.combos[attacker.id];
      combo.count++;
      combo.timer = 1300;
      const ix = defender.x + rand(-28, 28);
      const iy = defender.y - rand(48, 148);
      this.shake = Math.max(this.shake, 4 + damage * 0.24);
      const palette = [col.note || '#ffe27a', col.accent2 || '#ff5b8a', col.accent || '#ffd23f', col.scent || '#8df5dd'];
      this._spawnNotes(ix, iy, 4, palette, 0, 170);
      this._spawnRing(ix, iy, { size: 22, grow: 150, color: col.accent2 || col.aura, lineWidth: 5, life: 24, glow: true });
      this._spawnGlow(ix, iy, col.aura, 78, 16, 0.56);
      this._spawnSparks(ix, iy, 9, col.aura2 || col.aura, 320, 0.9);
      this._spawnSparks(ix, iy, 4, '#fff8e7', 260, 0.6);
      // wider sound wave from the singer
      this._spawnRing(attacker.x, attacker.y - 105, { size: 40, grow: 360, color: col.aura, lineWidth: 4, life: 30, glow: true, alpha: 0.45 });
      if (damage > 0) this._spawnNotes(defender.x, defender.y - 150, 2, palette, attacker.facing, 220);
    }

    _ultFinal(attacker, defender, m) {
      if (!this.ult) return;
      attacker.ultSinging = false;
      defender.ultSinging = false;
      defender.state = 'hit';
      defender.stateFrame = 0;
      defender.stateDur = 999;
      defender.hitBy = attacker.id;
      const finalMove = {
        name: m.name + ' · 终', anim: 'ultfinal',
        damage: m.finalDamage, hitstun: m.finalHitstun, blockstun: 0, hitstop: m.finalHitstop,
        knockback: m.finalKnockback, launch: m.finalLaunch, meterGain: 0,
        sfxHit: 'hitSkill', spark: 'ultfinal', cost: 1
      };
      const col = attacker.char.colors;
      const palette = [col.note || '#ffe27a', col.accent2 || '#ff5b8a', col.accent || '#ffd23f', col.scent || '#8df5dd'];
      this._spawnRing(attacker.x, attacker.y - 110, { size: 40, grow: 520, color: col.aura, lineWidth: 12, life: 40, glow: true });
      this._spawnRing(defender.x, defender.y - 105, { size: 30, grow: 380, color: col.aura2, lineWidth: 9, life: 36, glow: true });
      this._spawnNotes(defender.x, defender.y - 150, 20, palette, 0, 380);
      this._spawnGlow(defender.x, defender.y - 110, col.aura, 200, 30, 0.8);
      this.shake = Math.max(this.shake, 22);
      this.flash = Math.max(this.flash, 0.42);
      this.flashColor = col.aura2 || '#fff4df';
      this._applyHit(attacker, defender, finalMove, {
        isUltFinal: true, dir: attacker.facing, hitX: defender.x, hitY: defender.y - 112
      });
      this._finishUlt(attacker, defender);
    }

    _finishUlt(attacker, defender) {
      const wasUlt = this.ult;
      this.ult = null;
      if (attacker) attacker.ultSinging = false;
      if (defender) defender.ultSinging = false;
      if (this.phase === 'ult') {
        this.phase = 'fight';
        for (let i = 0; i < 2; i++) {
          const f = this.fighters[i];
          if (f.state === 'attack' || f.state === 'guardSkill') f.forceIdle();
        }
        if (attacker) {
          attacker.state = 'idle';
          attacker.stateFrame = 0;
          attacker.stateDur = 0;
          attacker.move = null;
          attacker.moveId = null;
          attacker.vx = 0;
        }
      }
      if (wasUlt && (!wasUlt.liUlt || wasUlt.stage === 1)) {
        this.emit('ultEnd', {
          attackerId: wasUlt.attackerId,
          ko: this.phase === 'roundEnd' || this.phase === 'matchEnd'
        });
      }
    }

    _updateRoundEnd() {
      const a = this.fighters[0];
      const b = this.fighters[1];
      a.update(this._blank, b, DT);
      b.update(this._blank, a, DT);
      this.roundEndTimer--;
      if (this.roundEndTimer <= 0) {
        if (this.matchWinner >= 0) {
          this.phase = 'matchEnd';
          this.emit('matchEnd', {
            winnerIndex: this.matchWinner,
            wins: this.wins.slice(),
            round: this.round
          });
        } else if (this.roundWinner >= 0) {
          this._resetRound(this.round + 1);
        } else {
          this._resetRound(this.round);
        }
      }
    }

    _updateMatchEnd() {
      const a = this.fighters[0];
      const b = this.fighters[1];
      a.update(this._blank, b, DT);
      b.update(this._blank, a, DT);
    }

    _updateCombos() {
      for (let i = 0; i < 2; i++) {
        const combo = this.combos[i];
        const target = this.fighters[1 - i];
        if (combo.timer > 0) combo.timer--;
        if (target.state !== 'hit' && target.state !== 'ko') combo.count = 0;
        if (combo.timer <= 0) combo.count = 0;
      }
    }

    _endRound(winnerIndex, reason) {
      if (this.phase !== 'fight' && this.phase !== 'ult') return;
      this.phase = 'roundEnd';
      this.roundEndTimer = 152;
      this.roundWinner = winnerIndex;
      this.koReason = reason;
      if (winnerIndex >= 0) {
        this.wins[winnerIndex]++;
        if (this.wins[winnerIndex] >= SBKD.ROUNDS_TO_WIN) this.matchWinner = winnerIndex;
      }
      this.projectiles = [];
      this.freezeFrames = Math.max(this.freezeFrames, 0);
      for (let i = 0; i < 2; i++) {
        if (this.fighters[i].state !== 'ko') this.fighters[i].forceIdle();
      }
      this.emit('roundEnd', {
        winnerIndex: winnerIndex,
        reason: reason,
        wins: this.wins.slice(),
        round: this.round,
        matchWinner: this.matchWinner
      });
      if (reason === 'ko') {
        SBKD.Audio.sfx('ko');
        this.shake = Math.max(this.shake, 20);
        this.flash = 0.65;
        this.flashColor = '#fff4df';
      } else if (reason === 'time') {
        SBKD.Audio.sfx('time');
      }
    }

    _resolvePushbox() {
      const a = this.fighters[0];
      const b = this.fighters[1];
      if (a.state === 'ko' || b.state === 'ko') return;
      const dx = b.x - a.x;
      const minDist = 54;
      const ad = Math.abs(dx);
      if (ad >= minDist) return;
      const sign = dx >= 0 ? 1 : -1;
      const overlap = minDist - ad;
      const half = overlap / 2;
      const a0 = a.x;
      const b0 = b.x;
      a.x = clamp(a.x - sign * half, B.left, B.right);
      b.x = clamp(b.x + sign * half, B.left, B.right);
      const remain = minDist - Math.abs(b.x - a.x);
      if (remain > 0.01) {
        if (a.x <= B.left + 0.1) b.x = clamp(b.x + sign * remain, B.left, B.right);
        else if (b.x >= B.right - 0.1) a.x = clamp(a.x - sign * remain, B.left, B.right);
        else if (Math.abs(b.x - b0) < 0.01) a.x = clamp(a.x - sign * remain, B.left, B.right);
        else if (Math.abs(a.x - a0) < 0.01) b.x = clamp(b.x + sign * remain, B.left, B.right);
      }
    }

    /* ---------------------------- COMBAT ---------------------------- */

    getHurtbox(f) {
      const w = 52 * f.char.width;
      const h = 176 * f.char.scale;
      return { x: f.x - w / 2, y: f.y - h, w: w, h: h };
    }

    getHitbox(a, m) {
      const hb = m.hitbox;
      if (!hb) return null;
      if (hb.centered) {
        return { x: a.x + hb.x, y: a.y + hb.y, w: hb.w, h: hb.h };
      }
      const x = a.facing === 1 ? a.x + hb.x : a.x - hb.x - hb.w;
      return { x: x, y: a.y + hb.y, w: hb.w, h: hb.h };
    }

    _resolveMelee() {
      for (let i = 0; i < 2; i++) {
        if (this.phase !== 'fight') break;
        const a = this.fighters[i];
        const d = this.fighters[1 - i];
        if (a.state !== 'attack' || !a.move) continue;
        const m = a.move;
        if (!m.hitbox) continue;
        const f = a.stateFrame;
        if (f < m.startup || f >= m.startup + m.active) continue;
        if (d.state === 'ko') continue;

        const hb = this.getHitbox(a, m);
        const hurt = this.getHurtbox(d);
        if (!boxesOverlap(hb, hurt)) continue;

        if (m.hitCount) {
          if (a.hitIndex >= m.hitCount) continue;
          if (a.hitTick > 0) continue;
          const isFinal = a.hitIndex === m.hitCount - 1;
          const landed = this._applyHit(a, d, m, { isMulti: true, isFinal: isFinal });
          if (landed) {
            a.attackConnected = true;
            if (isFinal) {
              a.hitIndex = m.hitCount;
              a.hitTick = 999;
            } else {
              a.hitIndex++;
              a.hitTick = m.hitInterval;
            }
          }
        } else {
          if (a.attackConnected) continue;
          const landed = this._applyHit(a, d, m, {});
          if (landed) a.attackConnected = true;
        }
      }
    }

    _projectileSpecToMove(p) {
      const s = p.spec;
      const names = { bolt: '雷矢', bottle: '大宝回旋', scent: '神秘气味', iceShard: '冰锥', iceChain: '冰棱锁链' };
      return {
        name: s.name || names[p.type] || '飞行道具', anim: 'skill',
        damage: s.damage, hitstun: s.hitstun, blockstun: s.blockstun, hitstop: s.hitstop,
        knockback: s.knockback, launch: s.launch, meterGain: s.meterGain || 0,
        sfxHit: s.sfxHit || 'hitLight', spark: s.spark || 'small', freeze: s.freeze || 0
      };
    }

    _spawnScent(p) {
      if (!p || !p.spec || !p.spec.scent) return null;
      const spec = p.spec.scent;
      const dir = p.dir;
      const sp = {
        uid: ++this.projectileUid, type: 'scent', owner: p.owner, dir: dir,
        x: p.x, y: p.owner.y + (spec.y != null ? spec.y : -46),
        vx: dir * (spec.speed || 400), w: spec.w || 150, h: spec.h || 78,
        life: spec.life || 58, maxLife: spec.life || 58, spec: spec,
        seed: Math.random() * 100, dead: false, hitDone: false
      };
      this.projectiles.push(sp);
      const c = p.owner.char.colors;
      this._spawnScentPuff(p.x, sp.y, c, 0.65);
      this._spawnRing(p.x, sp.y, { size: 14, grow: 92, color: c.scent || '#8df5dd', lineWidth: 3.5, life: 22, glow: true, alpha: 0.55 });
      this._spawnNotes(p.x, sp.y - 18, 2, [c.note || '#ffe27a', c.accent2, c.scent || '#8df5dd'], dir, 150);
      return sp;
    }

    _spawnProjectileHitFx(p) {
      const c = p.owner.char.colors;
      const tone = p.type === 'bolt' ? '#7eeaff' : (p.type === 'iceShard' || p.type === 'iceChain') ? (c.ice || '#9df0ff') : (c.scent || '#8df5dd');
      this._spawnRing(p.x, p.y, { size: 14, grow: 60, color: tone, lineWidth: 4, life: 20, glow: true });
      if (p.type === 'bolt') {
        this._spawnSparks(p.x, p.y, 14, '#8df1ff', 520);
        this._spawnGlow(p.x, p.y, '#8df1ff', 80, 18, 0.7);
        this._spawnBolts(p.x, p.y, 4, '#d6fbff', 52, 14);
      } else if (p.type === 'bottle') {
        this._spawnLotionSplash(p.x, p.y, c, 1.1);
        this._spawnScentPuff(p.x, p.y, c, 0.8);
        this._spawnNotes(p.x, p.y - 10, 3, [c.note || '#ffe27a', c.accent2, c.scent || '#8df5dd'], p.dir, 200);
        this.shake = Math.max(this.shake, 8);
      } else if (p.type === 'iceShard' || p.type === 'iceChain') {
        this._spawnIcePrison(p.x, p.y, c);
        if (p.type === 'iceChain') this._spawnBolts(p.x, p.y - 40, 5, c.thunder || '#b9a3ff', 50, 14);
      } else if (p.type === 'scent') {
        this._spawnScentPuff(p.x, p.y, c, 1.15);
        this._spawnGlow(p.x, p.y, c.scent || '#8df5dd', 82, 18, 0.6);
        this._spawnSparks(p.x, p.y, 8, c.scent || '#8df5dd', 300, 0.8);
        this._spawnNotes(p.x, p.y - 12, 2, [c.note || '#ffe27a', c.accent2, c.scent || '#8df5dd'], p.dir, 160);
      }
    }

    _updateProjectiles() {
      for (let i = 0; i < this.projectiles.length; i++) {
        const p = this.projectiles[i];
        if (!p || p.dead) continue;

        if (p.type === 'bottle') {
          p.x += p.vx * DT;
          p.spin = (p.spin || 0) + (p.vx >= 0 ? 1 : -1) * 0.48;
          p.life--;
          if (p.life <= 0) {
            p.dead = true;
            if (p.owner) p.owner.weaponOut = false;
            continue;
          }
          if (!p.returning) {
            const outDist = Math.abs(p.x - p.startX);
            if (outDist >= p.range || p.x < 82 || p.x > SBKD.WIDTH - 64) {
              p.returning = true;
              p.vx = -p.vx;
              if (!p.scentSpawned) {
                p.scentSpawned = true;
                this._spawnScent(p);
              }
              SBKD.Audio.sfx('swing');
            }
          } else {
            const dxOwner = p.x - p.owner.x;
            if (Math.abs(dxOwner) < 46 || p.x < -100 || p.x > SBKD.WIDTH + 100) {
              p.dead = true;
              p.owner.weaponOut = false;
              const ac = p.owner.char.colors;
              this._spawnScentPuff(p.owner.x + p.owner.facing * 38, p.owner.y - 108, ac, 0.4);
              this._spawnNotes(p.owner.x + p.owner.facing * 34, p.owner.y - 140, 2, [ac.note || '#ffe27a', ac.accent2 || '#ff5b8a'], p.owner.facing, 150);
              continue;
            }
          }
          if (this._frame % 2 === 0) {
            const ac = p.owner.char.colors;
            this._spawnScentPuff(p.x, p.y, ac, 0.24);
            if (this.particles.length < 400) {
              this._addParticle({
                type: 'circle', x: p.x + rand(-12, 12), y: p.y + rand(-18, 18),
                vx: rand(-50, 50), vy: rand(-30, 30), life: rand(10, 16), size: rand(2, 3.6),
                color: Math.random() < 0.4 ? '#fff6dd' : (ac.scent || '#8df5dd'), alpha: 0.65, drag: 0.95
              });
            }
          }
          const target = this.fighters[1 - p.owner.id];
          if (!p.dead && !p.hitDone && target && target.state !== 'ko') {
            const box = { x: p.x - p.w / 2, y: p.y - p.h / 2, w: p.w, h: p.h };
            if (boxesOverlap(box, this.getHurtbox(target))) {
              const hadGas = target.gasGuard > 0;
              const move = this._projectileSpecToMove(p);
              this._applyHit(p.owner, target, move, { isProjectile: true, dir: p.dir, hitX: p.x, hitY: p.y });
              if (hadGas) {
                p.dead = true;
                p.owner.weaponOut = false;
                this._spawnScentPuff(target.x, target.y - 100, target.char.colors, 0.5);
              } else {
                p.hitDone = true;
              }
              this._spawnProjectileHitFx(p);
              if (this.phase !== 'fight') break;
            }
          }
          continue;
        }

        if (p.type === 'iceChain') {
          p.x += p.vx * DT;
          p.life--;
          if (p.life <= 0 || p.x < -160 || p.x > SBKD.WIDTH + 160) { p.dead = true; continue; }
          if (this._frame % 4 === 0) {
            this._spawnRain(p.x + rand(-40, 40), p.y - 110, p.owner.char.colors.water || '#4fc4ff', 3);
            this._spawnBolts(p.x, p.y - 80, 2, p.owner.char.colors.thunder || '#b9a3ff', 36, 10);
          }
          const target = this.fighters[1 - p.owner.id];
          if (!target || target.state === 'ko') continue;
          const box = { x: p.x - p.w / 2, y: p.y - p.h / 2, w: p.w, h: p.h };
          if (boxesOverlap(box, this.getHurtbox(target))) {
            const move = this._projectileSpecToMove(p);
            this._applyHit(p.owner, target, move, { isProjectile: true, dir: p.dir, hitX: p.x, hitY: p.y });
            p.dead = true;
            this._spawnProjectileHitFx(p);
            if (this.phase !== 'fight') break;
          }
          continue;
        }

        // straight projectiles: Su's lightning bolt, Li's ice shard and winfei's scent wave
        p.x += p.vx * DT;
        p.life--;
        if (p.x < -160 || p.x > SBKD.WIDTH + 160 || p.life <= 0) {
          p.dead = true;
          continue;
        }
        if (p.type === 'scent') {
          if (this._frame % 3 === 0) {
            this._spawnScentPuff(p.x, p.y, p.owner.char.colors, 0.28);
          }
        } else if (p.type === 'iceShard') {
          if (this._frame % 3 === 0) {
            this._spawnShards(p.x - p.dir * 30, p.y, 2, p.owner.char.colors.ice || '#9df0ff', p.dir);
          }
        } else if (this._frame % 2 === 0 && this.particles.length < 420) {
          this._addParticle({
            type: 'circle', x: p.x - p.dir * (10 + Math.random() * 36), y: p.y + rand(-12, 12),
            vx: -p.dir * rand(20, 90), vy: rand(-35, 35), life: 12 + Math.floor(Math.random() * 8),
            size: rand(1.5, 3.2), color: Math.random() < 0.35 ? '#ffffff' : '#67e6ff', alpha: 0.7, drag: 0.94
          });
        }
        const target = this.fighters[1 - p.owner.id];
        if (!target || target.state === 'ko') continue;
        const box = { x: p.x - p.w / 2, y: p.y - p.h / 2, w: p.w, h: p.h };
        if (boxesOverlap(box, this.getHurtbox(target))) {
          const move = this._projectileSpecToMove(p);
          this._applyHit(p.owner, target, move, { isProjectile: true, dir: p.dir, hitX: p.x, hitY: p.y });
          p.dead = true;
          this._spawnProjectileHitFx(p);
          if (this.phase !== 'fight') break;
        }
      }

      this.projectiles = this.projectiles.filter((p) => !p.dead);
      for (let i = 0; i < 2; i++) {
        const f = this.fighters[i];
        if (f.weaponOut) {
          const hasBottle = this.projectiles.some((p) => p.owner === f && p.type === 'bottle' && !p.dead);
          if (!hasBottle) f.weaponOut = false;
        }
      }
    }

    _applyHit(attacker, defender, move, opts) {
      opts = opts || {};
      if (this.phase !== 'fight' && this.phase !== 'ult') return false;
      if (!defender || defender.state === 'ko') return false;

      if (defender.gasGuard > 0 && !opts.isCounter && !opts.bypassGasGuard) {
        return this._triggerGasGuard(attacker, defender, move, opts);
      }
      if (defender.iceShell > 0 && !opts.isCounter && !opts.bypassGasGuard) {
        return this._triggerIceShell(attacker, defender, move, opts);
      }

      let damage, hitstun, blockstun, hitstop, knockback, launch, sfxHit, spark;
      if (opts.isMulti) {
        const final = !!opts.isFinal;
        damage = final ? move.finalDamage : move.damage;
        hitstun = final ? move.finalHitstun : move.hitstun;
        blockstun = move.blockstun;
        hitstop = final ? move.finalHitstop : move.hitstop;
        knockback = final ? move.finalKnockback : move.knockback;
        launch = final ? move.finalLaunch : (move.launch || 0);
        sfxHit = final ? (move.finalSfxHit || move.sfxHit) : move.sfxHit;
        spark = move.spark;
      } else {
        damage = move.damage;
        hitstun = move.hitstun;
        blockstun = move.blockstun;
        hitstop = move.hitstop;
        knockback = move.knockback;
        launch = move.launch || 0;
        sfxHit = move.sfxHit;
        spark = move.spark;
      }
      damage = Math.max(1, Math.round(damage * attacker.char.damageScale));

      const dir = opts.dir || attacker.facing;
      const hpX = opts.hitX != null ? opts.hitX : defender.x - dir * 18;
      const hpY = opts.hitY != null ? opts.hitY : defender.y - 110 - Math.random() * 26;
      const col = attacker.char.colors;
      const blocking = defender.state === 'guard';

      if (blocking) {
        const chip = Math.max(2, Math.round(damage * 0.12));
        defender.hp = Math.max(1, defender.hp - chip);
        defender.energy = Math.min(100, defender.energy + 4);
        attacker.energy = Math.min(100, attacker.energy + 2);
        defender.guardStun = Math.max(defender.guardStun, blockstun);
        defender.state = 'guard';
        defender.stateFrame = 0;
        defender.vx = dir * (knockback * 0.34) / defender.char.weight;
        defender.flash = 4;
        this.freezeFrames = Math.max(this.freezeFrames, Math.min(5, Math.max(2, Math.ceil(hitstop * 0.55))));
        this.shake = Math.max(this.shake, 3 + damage * 0.035);
        this.combos[attacker.id].count = 0;
        this.combos[attacker.id].timer = 0;
        SBKD.Audio.sfx('block');
        this._spawnSparks(hpX, hpY, 7, '#bfe9ff', 300);
        this._spawnRing(hpX, hpY, { size: 8, grow: 30, color: '#a9e4ff', lineWidth: 3, life: 14 });
        this._spawnGlow(hpX, hpY, '#9edcff', 34, 10, 0.4);
        return true;
      }

      const wasHit = defender.state === 'hit' && defender.hitBy === attacker.id;
      defender.hp = Math.max(0, defender.hp - damage);

      if (defender.hp <= 0) {
        defender.state = 'ko';
        defender.stateFrame = 0;
        defender.stateDur = 999;
        defender.vx = dir * Math.max(knockback * 1.1, 520) / Math.max(0.85, defender.char.weight);
        defender.vy = -620 / Math.max(0.85, Math.sqrt(defender.char.weight));
        defender.onGround = false;
        defender.hitBy = attacker.id;
        defender.flash = 12;
        attacker.energy = Math.min(100, attacker.energy + (move.meterGain || 0));
        this.freezeFrames = Math.max(this.freezeFrames, 10);
        this.shake = 22;
        this.flash = 0.7;
        this.flashColor = '#fff4dd';
        this.combos[attacker.id].count = wasHit ? this.combos[attacker.id].count + 1 : 1;
        this.combos[attacker.id].timer = 120;
        this._spawnKOEffects(hpX, hpY, dir, col);
        this._spawnKOEffects(defender.x, defender.y - 90, dir, defender.char.colors);
        this._endRound(attacker.id, 'ko');
        return true;
      }

      defender.energy = Math.min(100, defender.energy + damage * 0.11);
      attacker.energy = Math.min(100, attacker.energy + (move.meterGain || 0));
      defender.state = 'hit';
      defender.stateFrame = 0;
      defender.stateDur = hitstun;
      defender.hitstun = hitstun;
      defender.hitBy = attacker.id;
      defender.flash = 8;
      defender.onGround = defender.onGround && !(launch < 0);
      if (!defender.onGround) {
        defender.y = Math.min(defender.y, G - 0.01);
      }
      defender.vx = dir * knockback / defender.char.weight;
      if (launch < 0) {
        defender.vy = launch / Math.max(0.85, Math.sqrt(defender.char.weight));
      } else if (defender.onGround) {
        defender.vy = 0;
      }

      if (move.freeze && !blocking && defender.state === 'hit' && defender.hp > 0 && !opts.isUltFinal) {
        defender.frozen = Math.max(defender.frozen, move.freeze);
        defender.frozenBy = attacker.id;
        defender.stateDur = Math.max(defender.stateDur, move.freeze);
        defender.vx = 0;
        defender.vy = 0;
        this._spawnIcePrison(defender.x, defender.y - 96, defender.char.colors);
      }

      if (wasHit) this.combos[attacker.id].count++;
      else this.combos[attacker.id].count = 1;
      this.combos[attacker.id].timer = 95;

      this.freezeFrames = Math.max(this.freezeFrames, hitstop);
      this.shake = Math.max(this.shake, opts.isMulti ? 4 + damage * 0.08 : 5 + damage * 0.1);
      if (move.cost || spark === 'fire' || spark === 'quake') {
        this.flash = Math.max(this.flash, 0.22);
        this.flashColor = col.aura;
      }
      SBKD.Audio.sfx(sfxHit || 'hitLight');
      this._spawnHitEffects(hpX, hpY, spark, col, damage, dir);
      return true;
    }

    _triggerIceShell(attacker, defender, move, opts) {
      defender.iceShell = 0;
      defender.gasGuard = 0;
      defender.state = 'idle';
      defender.stateFrame = 0;
      defender.stateDur = 0;
      defender.guardStun = 0;
      defender.vx = 0;
      defender.flash = 8;
      const col = defender.char.colors;
      this.freezeFrames = Math.max(this.freezeFrames, 8);
      this.shake = Math.max(this.shake, 10);
      this.flash = Math.max(this.flash, 0.18);
      this.flashColor = col.ice || '#9df0ff';
      SBKD.Audio.sfx('iceHit');
      this.combos[attacker.id].count = 0;
      this.combos[attacker.id].timer = 0;
      this._spawnIcePrison(defender.x, defender.y - 96, col);
      if (!opts.isProjectile) {
        const burst = defender.char.moves.guardBurst;
        if (burst) {
          this.freezeFrames = Math.max(this.freezeFrames, 8);
          this._applyHit(defender, attacker, burst, {
            isCounter: true, dir: defender.facing,
            hitX: attacker.x - defender.facing * 14, hitY: attacker.y - 112
          });
        }
      }
      return true;
    }

    _spawnIcePrison(x, y, col) {
      const ice = (col && col.ice) || '#9df0ff';
      this._spawnRing(x, y, { size: 16, grow: 120, color: ice, lineWidth: 6, life: 24, glow: true });
      this._spawnGlow(x, y, ice, 110, 18, 0.6);
      this._spawnSparks(x, y, 12, '#e8fbff', 340, 0.9);
      for (let i = 0; i < 8; i++) {
        this._addParticle({
          type: 'shard', x: x + rand(-38, 38), y: y + rand(-55, 45),
          vx: rand(-90, 90), vy: -rand(60, 220), grav: 700,
          life: 22 + Math.floor(Math.random() * 10), size: rand(4, 9),
          color: i % 3 === 0 ? '#ffffff' : ice, rot: rand(0, TAU), rotV: rand(-6, 6)
        });
      }
    }

    _spawnRain(x, y, color, count) {
      for (let i = 0; i < count; i++) {
        this._addParticle({
          type: 'streak', x: x + rand(-70, 70), y: y + rand(-40, 40),
          vx: rand(-30, 30), vy: rand(420, 780), life: 16 + Math.floor(Math.random() * 10),
          size: rand(1.6, 3), color: i % 3 === 0 ? '#ffffff' : color
        });
      }
    }

    _triggerGasGuard(attacker, defender, move, opts) {
      defender.gasGuard = 0;
      defender.state = 'idle';
      defender.stateFrame = 0;
      defender.stateDur = 0;
      defender.guardStun = 0;
      defender.vx = 0;
      defender.flash = 8;
      const col = defender.char.colors;
      this.freezeFrames = Math.max(this.freezeFrames, 7);
      this.shake = Math.max(this.shake, 10);
      this.flash = Math.max(this.flash, 0.18);
      this.flashColor = col.gas || '#b6fff0';
      SBKD.Audio.sfx('gasBurst');
      this.combos[attacker.id].count = 0;
      this.combos[attacker.id].timer = 0;
      this._spawnGasBurst(defender.x, defender.y - 108, col, 1.4);
      if (!opts.isProjectile) {
        const burst = defender.char.moves.gasBurst;
        if (burst) {
          this.freezeFrames = Math.max(this.freezeFrames, 8);
          const usedDefender = defender;
          this._applyHit(usedDefender, attacker, burst, {
            isCounter: true, dir: usedDefender.facing,
            hitX: attacker.x - usedDefender.facing * 14, hitY: attacker.y - 112
          });
        }
      }
      return true;
    }

    _spawnHitEffects(x, y, spark, col, damage, dir) {
      const heavy = spark === 'big' || spark === 'fire' || spark === 'quake' || spark === 'gas' || spark === 'scent' || spark === 'ultfinal' || damage > 90;
      this._spawnSparks(x, y, heavy ? 16 : 9, col.aura, heavy ? 540 : 340, 1.1);
      this._spawnRing(x, y, {
        size: heavy ? 16 : 10, grow: heavy ? 62 : 38, color: col.aura,
        lineWidth: heavy ? 5 : 3.5, life: heavy ? 22 : 16, glow: true
      });
      this._spawnGlow(x, y, col.aura2 || col.aura, heavy ? 68 : 36, heavy ? 14 : 10, 0.55);

      if (spark === 'fire' && col.fire) {
        this._spawnEmbers(x, y, 24, col.fire || '#ff7a3c', dir);
        this._spawnEmbers(x, y, 10, '#ffe082', dir);
        this._spawnRing(x, y, { size: 22, grow: 106, color: col.fire || '#ff7a3c', lineWidth: 7, life: 26, glow: true });
        this._spawnGlow(x, y, col.fireLight || '#ffe082', 100, 18, 0.6);
      } else if (spark === 'fire') {
        this._spawnEmbers(x, y, 26, col.aura, dir);
        this._spawnEmbers(x, y, 10, '#ffe7a2', dir);
        this._spawnRing(x, y, { size: 24, grow: 92, color: '#ffb347', lineWidth: 7, life: 26, glow: true });
      } else if (spark === 'ice') {
        this._spawnSparks(x, y, 12, '#d6f8ff', 440, 1.0);
        this._spawnGlow(x, y, col.ice || '#9df0ff', 92, 18, 0.65);
        this._spawnRing(x, y, { size: 18, grow: 96, color: col.ice || '#9df0ff', lineWidth: 5, life: 24, glow: true });
        this._spawnShards(x, y, 8, '#c7f4ff', dir);
      } else if (spark === 'wind') {
        this._spawnScentPuff(x, y, col, 0.85);
        this._spawnRing(x, y, { size: 14, grow: 110, color: col.accent || '#8de9ff', lineWidth: 4, life: 20, glow: true });
        this._spawnSparks(x, y, 8, '#e4f7ff', 380, 0.8);
      } else if (spark === 'electric') {
        this._spawnBolts(x, y, 9, '#9cf3ff', 90, 18);
        this._spawnSparks(x, y, 10, '#dffcff', 480, 0.8);
        this._spawnGlow(x, y, '#8df1ff', 86, 18, 0.65);
      } else if (spark === 'quake') {
        this.shake = Math.max(this.shake, 16);
        this._spawnShards(x, y, 12, col.aura, dir);
        this._spawnDust(x, y + 90, 8, -dir, '#d2a27b');
        this._spawnRing(x, y + 90, { size: 30, grow: 110, color: '#ffd166', lineWidth: 7, life: 26, glow: true });
      } else if (spark === 'star') {
        this._spawnStars(x, y, 10, col.aura, 420);
        this._spawnStars(x, y, 6, col.accent2, 300);
        this._spawnSparks(x, y, 6, '#ffffff', 300, 0.8);
      } else if (spark === 'lotion') {
        this._spawnLotionSplash(x, y, col, 1);
        this._spawnScentPuff(x, y, col, 0.55);
      } else if (spark === 'scent') {
        this._spawnScentPuff(x, y, col, 1);
        this._spawnSparks(x, y, 6, col.scent || '#8df5dd', 260, 0.7);
      } else if (spark === 'gas') {
        this._spawnGasBurst(x, y, col, 1.1);
      } else if (spark === 'ultfinal') {
        const palette = [col.note || '#ffe27a', col.accent2 || '#ff5b8a', col.accent || '#ffd23f', col.scent || '#8df5dd'];
        this._spawnNotes(x, y, 24, palette, dir, 380);
        this._spawnSparks(x, y, 28, col.aura || '#ffd23f', 680, 1.3);
        this._spawnSparks(x, y, 16, '#ffffff', 520, 1.0);
        this._spawnStars(x, y, 10, col.aura2 || '#ff86b7', 460);
        this._spawnRing(x, y, { size: 26, grow: 240, color: col.aura, lineWidth: 10, life: 34, glow: true });
        this._spawnRing(x, y, { size: 14, grow: 160, color: '#fff6e4', lineWidth: 4, life: 26, glow: true });
      } else if (heavy) {
        this._spawnSparks(x, y, 6, '#fff2d8', 420, 0.8);
        this._spawnStars(x, y, 3, '#fff4db', 280);
      }
    }

    _spawnKOEffects(x, y, dir, col) {
      this._spawnRing(x, y, { size: 24, grow: 180, color: col.aura || '#fff0c9', lineWidth: 9, life: 36, glow: true });
      this._spawnRing(x, y, { size: 10, grow: 115, color: '#fff5e2', lineWidth: 4, life: 28, glow: true });
      this._spawnGlow(x, y, col.aura2 || col.aura || '#ffffff', 155, 28, 0.8);
      this._spawnSparks(x, y, 32, col.aura || '#ffd08a', 750, 1.4);
      this._spawnSparks(x, y, 14, '#fff4df', 600, 1.0);
      this._spawnStars(x, y, 8, '#ffe9ad', 520);
      for (let i = 0; i < 14; i++) {
        this._addParticle({
          type: 'petal', x: x + rand(-40, 40), y: y + rand(-40, 40),
          vx: rand(-320, 320), vy: rand(-420, -30), grav: 220, drag: 0.97,
          life: 42 + Math.floor(Math.random() * 30), size: rand(5, 10),
          color: i % 2 ? (col.accent || '#ffd08a') : '#ffd9a0', rot: rand(0, TAU), rotV: rand(-6, 6)
        });
      }
      for (let i = 0; i < 12; i++) {
        this._addParticle({
          type: 'streak', x: x + rand(-80, 80), y: y + rand(-80, 80),
          vx: dir * rand(300, 900), vy: rand(-200, 200), life: rand(12, 24), size: rand(2, 4),
          color: '#ffe8c2'
        });
      }
    }

    _handleFighterEvents() {
      for (let i = 0; i < 2; i++) {
        const f = this.fighters[i];
        const col = f.char.colors;

        if (f.justLanded) {
          this._spawnDust(f.x, f.y, 6, f.facing, '#e2b18b');
          SBKD.Audio.sfx('land');
        }

        if (f.state === 'run' && f.onGround && (this._frame + i * 4) % 9 === 0) {
          const back = -Math.sign(f.vx || f.facing);
          this._spawnDust(f.x + back * 22, f.y, 1, back, '#e2b18b');
        }

        if (f.state === 'dash' && f.stateFrame % 2 === 0) {
          this._spawnDust(f.x - f.dashDir * 20, f.y, 2, -f.dashDir, '#e7b992');
          if (this.particles.length < 400) {
            this._addParticle({
              type: 'streak', x: f.x - f.dashDir * 24 + rand(-8, 8), y: f.y - rand(30, 150),
              vx: f.dashDir * rand(320, 620), vy: rand(-30, 30), life: rand(10, 18),
              size: rand(2, 3.5), color: col.aura
            });
          }
        }

        if (f.state === 'guardSkill' && f.gasGuard > 0 && (this._frame + i * 2) % 3 === 0) {
          if (f.iceShell > 0) {
            this._spawnShards(f.x + f.facing * 18, f.y - 102, 2, col.ice || '#9df0ff', f.facing);
            this._spawnSparks(f.x + f.facing * 18, f.y - 102, 3, col.iceLight || '#e8fbff', 200, 0.6);
          } else {
            this._spawnScentPuff(f.x + f.facing * 18, f.y - 102, col, 0.32);
          }
        }
        if (f.frozen > 0 && this._frame % 8 === 0) {
          this._spawnShards(f.x, f.y - 96, 2, col.ice || '#9df0ff', 0);
        }

        if (f.state === 'attack' && f.move) {
          const m = f.move;
          const sf = f.stateFrame;

          if (m.cost && sf >= 1 && sf < m.startup && sf % 2 === 0) {
            this._spawnChargeParticles(f, m);
          }

          if (m.projectile && !f.projectileSpawned && sf >= m.spawnFrame) {
            f.projectileSpawned = true;
            this._spawnProjectile(f, m);
          }

          if (m.impactFrame && !f.impactSpawned && sf >= m.impactFrame) {
            f.impactSpawned = true;
            this.shake = Math.max(this.shake, 17);
            this.flash = Math.max(this.flash, 0.18);
            this.flashColor = col.aura;
            SBKD.Audio.sfx('quake');
            const gx = f.x + f.facing * 42;
            const gy = f.y - 4;
            this._spawnRing(gx, gy, { size: 34, grow: 205, color: col.aura, lineWidth: 10, life: 32, glow: true });
            this._spawnRing(gx, gy, { size: 16, grow: 130, color: '#fff0bd', lineWidth: 4, life: 24, glow: true });
            this._spawnDust(gx, gy, 16, f.facing, '#d7a886');
            this._spawnShards(gx, gy - 10, 16, col.aura, f.facing);
            this._spawnGlow(gx, gy - 20, col.aura2, 120, 20, 0.5);
          }

          if (m.cost && sf >= m.startup && sf < m.startup + m.active) {
            if (f.char.id === 'lin' && sf % 1 === 0) {
              const fx = f.x + f.facing * 98;
              const fy = f.y - 122;
              this._spawnEmbers(fx, fy, 6, col.aura, f.facing);
              this._spawnGlow(fx, fy, '#ffdf8a', 54, 8, 0.5);
              if (this.particles.length < 390) {
                this._addParticle({
                  type: 'streak', x: f.x + rand(-30, 20), y: f.y - rand(50, 150),
                  vx: -f.facing * rand(220, 420), vy: rand(-40, 40), life: 14, size: 3, color: '#ffb347'
                });
              }
            } else if (f.char.id === 'xia' && sf % 2 === 0) {
              const fx = f.x + f.facing * 76;
              const fy = f.y - 122;
              this._spawnStars(fx, fy, 2, col.aura, 220);
              this._spawnGlow(fx, fy, col.aura2, 30, 8, 0.3);
            }
          }

          if (f.char.id === 'winfei') {
            const palette = [col.note || '#ffe27a', col.accent2, col.accent, col.scent || '#8df5dd'];
            if (m.anim === 'far' && sf >= 1 && sf < m.startup && sf % 2 === 0) {
              this._spawnScentPuff(f.x + f.facing * 30, f.y - 104, col, 0.22);
              this._spawnNotes(f.x + f.facing * 26, f.y - 150, 1, palette, f.facing, 90);
            }
          }

          if (f.char.id === 'lixian') {
            const liPal = [col.ice || '#9df0ff', col.fire || '#ff7a3c', col.accent || '#8de9ff', col.fireLight || '#ffe082'];
            if ((m.anim === 'l_far' || m.anim === 'l_downfar') && sf >= 1 && sf < m.startup && sf % 2 === 0) {
              this._spawnShards(f.x + f.facing * 34, f.y - 126, 2, col.ice || '#9df0ff', f.facing);
              if (m.anim === 'l_downfar') this._spawnBolts(f.x + f.facing * 30, f.y - 86, 2, col.thunder || '#b9a3ff', 24, 10);
            }
            if (/^l_near/.test(m.anim) && sf >= m.startup && sf < m.startup + m.active && sf % 2 === 0) {
              this._spawnSparks(f.x + f.facing * 70, f.y - 118, 5, liPal[sf % 2], 300, 0.85);
              if (m.anim === 'l_near6' && !f.impactSpawned) {
                f.impactSpawned = true;
                this.shake = Math.max(this.shake, 14);
                this._spawnRing(f.x + f.facing * 60, f.y - 96, { size: 28, grow: 240, color: col.fire || '#ff7a3c', lineWidth: 10, life: 30, glow: true });
                this._spawnEmbers(f.x + f.facing * 60, f.y - 96, 24, col.fire || '#ff7a3c', f.facing);
                SBKD.Audio.sfx('fire');
              }
            }
          }

          if (f.char.id === 'winfei') {
            const palette = [col.note || '#ffe27a', col.accent2, col.accent, col.scent || '#8df5dd'];
            if (m.anim === 'near1' && sf >= m.startup && !f.impactSpawned) {
              f.impactSpawned = true;
              const gx = f.x + f.facing * 74;
              const gy = f.y - 8;
              this.shake = Math.max(this.shake, 9);
              this._spawnLotionSplash(gx, gy - 14, col, 0.95);
              this._spawnScentPuff(gx, gy - 12, col, 0.55);
              this._spawnRing(gx, gy, { size: 20, grow: 112, color: col.accent, lineWidth: 5, life: 22, glow: true });
              this._spawnDust(gx, gy, 6, f.facing, '#e3dfd6');
              SBKD.Audio.sfx('slam');
            }
            if (m.anim === 'near2' && sf >= m.startup && sf < m.startup + m.active && sf % 2 === 0) {
              this._spawnScentPuff(f.x, f.y - 104, col, 0.24);
              if (this._frame % 4 === 0) this._spawnNotes(f.x, f.y - 122, 1, palette, f.facing, 100);
              if (this.particles.length < 400) {
                this._addParticle({
                  type: 'streak', x: f.x + rand(-18, 18), y: f.y - rand(40, 150),
                  vx: f.facing * rand(160, 360), vy: rand(-30, 30), life: 12, size: 3, color: col.accent
                });
              }
            }
          }
        }
      }
    }

    _spawnChargeParticles(f, m) {
      const col = f.char.colors;
      const id = f.char.id;
      const bx = f.x + rand(-38, 38) * f.char.width;
      const by = f.y - rand(30, 155);
      if (id === 'lixian') {
        this._addParticle({
          type: 'shard', x: bx, y: by, vx: rand(-80, 80), vy: -rand(90, 260), grav: 420,
          life: 16 + Math.floor(Math.random() * 10), size: rand(3, 6.5),
          color: Math.random() < 0.5 ? col.ice : col.fire, rot: rand(0, TAU), rotV: rand(-6, 6)
        });
      } else if (id === 'lin') {
        for (let i = 0; i < 2; i++) {
          this._addParticle({
            type: 'ember', x: bx, y: by, vx: rand(-60, 60), vy: -rand(80, 240), drag: 0.96,
            life: 18 + Math.floor(Math.random() * 14), size: rand(2, 4.5), color: i === 0 ? col.aura : col.aura2
          });
        }
      } else if (id === 'su') {
        this._addParticle({
          type: 'bolt', x: bx, y: by, vx: rand(-80, 80), vy: rand(-80, 80),
          life: 8 + Math.floor(Math.random() * 6), size: 2.4, len: rand(16, 30), color: '#8df1ff', seed: Math.random() * 100
        });
        if (Math.random() < 0.5) {
          this._addParticle({ type: 'circle', x: bx, y: by, life: 10, size: 2.5, color: '#dffcff', alpha: 0.6 });
        }
      } else if (id === 'shi') {
        this._addParticle({
          type: 'dust', x: f.x + rand(-45, 45), y: f.y - rand(0, 14),
          vx: rand(-100, 100), vy: -rand(20, 120), drag: 0.94, grav: 80,
          life: 18 + Math.floor(Math.random() * 14), size: rand(5, 10), color: '#d5a57f'
        });
        if (Math.random() < 0.35) {
          this._addParticle({
            type: 'shard', x: f.x + rand(-40, 40), y: f.y - 4, vx: rand(-140, 140), vy: -rand(160, 360), grav: 900,
            life: 20 + Math.floor(Math.random() * 10), size: rand(4, 8), color: col.aura, rot: rand(0, TAU), rotV: rand(-8, 8)
          });
        }
      } else {
        this._addParticle({
          type: 'star', x: bx, y: by, vx: rand(-80, 80), vy: rand(-110, 40), drag: 0.95,
          life: 14 + Math.floor(Math.random() * 10), size: rand(3.5, 7), color: Math.random() < 0.5 ? col.aura : col.aura2,
          rot: rand(0, TAU), rotV: rand(-5, 5)
        });
      }
    }

    _spawnProjectile(f, m) {
      const spec = m.projectile;
      const isBottle = spec.type === 'bottle';
      const p = {
        uid: ++this.projectileUid,
        type: spec.type,
        owner: f,
        dir: f.facing,
        x: f.x + f.facing * (isBottle ? 64 : 86),
        y: f.y + spec.y,
        vx: f.facing * spec.speed,
        w: spec.w,
        h: spec.h,
        life: spec.life,
        maxLife: spec.life,
        spec: spec,
        seed: Math.random() * 100,
        dead: false,
        hitDone: false
      };
      if (isBottle) {
        p.startX = p.x;
        p.range = spec.range || 500;
        p.returning = false;
        p.scentSpawned = false;
        p.spin = Math.random() * TAU;
        f.weaponOut = true;
        this.projectiles.push(p);
        SBKD.Audio.sfx('throwBottle');
        this.shake = Math.max(this.shake, 4);
        const col = f.char.colors;
        this._spawnScentPuff(p.x, p.y, col, 0.55);
        this._spawnNotes(p.x, p.y - 20, 3, [col.note || '#ffe27a', col.accent2 || '#ff5b8a', col.scent || '#8df5dd'], f.facing, 170);
        this._spawnRing(p.x, p.y, { size: 12, grow: 60, color: col.scent || '#8df5dd', lineWidth: 3, life: 18, glow: true, alpha: 0.55 });
        return p;
      }
      this.projectiles.push(p);
      if (spec.type === 'iceShard' || spec.type === 'iceChain') {
        SBKD.Audio.sfx('iceCast');
        this.shake = Math.max(this.shake, 5);
        this.flash = Math.max(this.flash, 0.1);
        this.flashColor = f.char.colors.ice || '#9df0ff';
        const ix = p.x;
        const iy = p.y;
        this._spawnGlow(ix, iy, f.char.colors.ice || '#9df0ff', 70, 14, 0.6);
        this._spawnShards(ix, iy, 6, f.char.colors.iceLight || '#e8fbff', f.facing);
        if (spec.type === 'iceChain') this._spawnBolts(ix, iy - 70, 4, f.char.colors.thunder || '#b9a3ff', 36, 12);
        return p;
      }
      SBKD.Audio.sfx('lightning');
      this.shake = Math.max(this.shake, 6);
      this.flash = Math.max(this.flash, 0.12);
      this.flashColor = '#bff4ff';
      const mx = p.x;
      const my = p.y;
      this._spawnGlow(mx, my, '#9cf3ff', 82, 16, 0.7);
      this._spawnBolts(mx, my, 5, '#d6fbff', 60, 14);
      this._spawnSparks(mx, my, 7, '#aef5ff', 360, 0.9);
      this._spawnRing(mx, my, { size: 8, grow: 42, color: '#7eeaff', lineWidth: 3, life: 16, glow: true });
      return p;
    }

    /* --------------------------- PARTICLES --------------------------- */

    _addParticle(p) {
      if (this.particles.length >= 460) return;
      if (p.life == null) p.life = 20;
      p.maxLife = p.maxLife || p.life;
      p.vx = p.vx || 0;
      p.vy = p.vy || 0;
      p.size = p.size || 2;
      p.rot = p.rot || 0;
      p.rotV = p.rotV || 0;
      this.particles.push(p);
    }

    _updateParticles() {
      const arr = this.particles;
      for (let i = arr.length - 1; i >= 0; i--) {
        const p = arr[i];
        p.life--;
        p.x += p.vx * DT;
        p.y += p.vy * DT;
        if (p.grav) p.vy += p.grav * DT;
        if (p.drag != null) {
          p.vx *= p.drag;
          p.vy *= p.drag;
        }
        if (p.rotV) p.rot += p.rotV * DT;
        if (p.life <= 0) arr.splice(i, 1);
      }
    }

    _spawnSparks(x, y, count, color, power, boost) {
      const b = boost || 1;
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * TAU;
        const sp = power * rand(0.35, 1.0);
        this._addParticle({
          type: 'spark', x: x + rand(-8, 8), y: y + rand(-8, 8),
          vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp * b - 40,
          life: 10 + Math.floor(Math.random() * 14), size: rand(1.8, 2.4) * b + 0.8,
          color: i % 3 === 0 ? '#fff6e3' : color, grav: 520, drag: 0.95
        });
      }
    }

    _spawnRing(x, y, o) {
      this._addParticle({
        type: 'ring', x: x, y: y, size: o.size, grow: o.grow, color: o.color,
        lineWidth: o.lineWidth || 4, life: o.life || 18, alpha: o.alpha == null ? 0.8 : o.alpha,
        glow: !!o.glow
      });
    }

    _spawnGlow(x, y, color, size, life, alpha) {
      this._addParticle({
        type: 'glow', x: x, y: y, size: size, life: life || 12,
        color: this._toRgba(color, 0.5), alpha: alpha == null ? 0.6 : alpha
      });
    }

    _spawnEmbers(x, y, count, color, dir) {
      for (let i = 0; i < count; i++) {
        this._addParticle({
          type: 'ember', x: x + rand(-16, 16), y: y + rand(-16, 16),
          vx: rand(-120, 120) + (dir || 0) * rand(0, 170), vy: -rand(40, 280),
          grav: -140, drag: 0.96, life: 16 + Math.floor(Math.random() * 16),
          size: rand(2, 4.8), color: i % 3 === 0 ? '#ffe6a3' : color
        });
      }
    }

    _spawnBolts(x, y, count, color, radius, life) {
      for (let i = 0; i < count; i++) {
        this._addParticle({
          type: 'bolt', x: x + rand(-radius, radius), y: y + rand(-radius, radius),
          vx: rand(-90, 90), vy: rand(-70, 70), life: (life || 12) + Math.floor(Math.random() * 6),
          size: rand(2, 3.4), len: rand(18, 38), color: color, seed: Math.random() * 100
        });
      }
    }

    _spawnStars(x, y, count, color, power) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * TAU;
        const sp = power * rand(0.3, 1.0);
        this._addParticle({
          type: 'star', x: x + rand(-10, 10), y: y + rand(-10, 10),
          vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 60, grav: 180, drag: 0.94,
          life: 16 + Math.floor(Math.random() * 14), size: rand(4, 8.5),
          color: i % 2 === 0 ? color : '#ffffff', rot: rand(0, TAU), rotV: rand(-8, 8)
        });
      }
    }

    _spawnShards(x, y, count, color, dir) {
      for (let i = 0; i < count; i++) {
        this._addParticle({
          type: 'shard', x: x + rand(-35, 35), y: y + rand(-6, 10),
          vx: rand(-190, 190) + (dir || 0) * rand(0, 120), vy: -rand(140, 430),
          grav: 1100, drag: 0.99, life: 20 + Math.floor(Math.random() * 16),
          size: rand(4, 9), color: i % 3 === 0 ? '#ffe6a3' : color,
          rot: rand(0, TAU), rotV: rand(-9, 9)
        });
      }
    }

    _spawnDust(x, y, count, dir, color) {
      for (let i = 0; i < count; i++) {
        this._addParticle({
          type: 'dust', x: x + rand(-16, 16), y: y + rand(-8, 2),
          vx: -dir * rand(40, 130) + rand(-40, 40), vy: -rand(10, 90),
          drag: 0.92, grav: -20, life: 16 + Math.floor(Math.random() * 14),
          size: rand(4, 9), color: color || '#e3b28c'
        });
      }
    }

    _spawnNotes(x, y, count, palette, dir, power) {
      const glyphs = ['♪', '♫', '♬', '♩'];
      palette = palette && palette.length ? palette : ['#ffe27a', '#ff5b8a', '#ffd23f', '#8df5dd'];
      for (let i = 0; i < count; i++) {
        this._addParticle({
          type: 'note', glyph: glyphs[Math.floor(Math.random() * glyphs.length)],
          x: x + rand(-26, 26), y: y + rand(-24, 24),
          vx: (dir || 0) * rand(10, 95) + rand(-75, 75),
          vy: -rand(45, power || 180), grav: -95, drag: 0.965,
          life: 28 + Math.floor(Math.random() * 30), size: rand(17, 30),
          color: palette[i % palette.length], rot: rand(-0.5, 0.5), rotV: rand(-1.6, 1.6), alpha: 0.95
        });
      }
    }

    _spawnLotionSplash(x, y, col, power) {
      const p = power || 1;
      const colors = ['#fffdf3', '#ffe9a8', (col && col.accent) || '#ffd23f', (col && col.scent) || '#8df5dd', '#ffffff'];
      this._spawnGlow(x, y, (col && col.scent) || '#b9fff0', 66 * p, 16, 0.45);
      this._spawnRing(x, y, { size: 10 * p, grow: 68 * p, color: (col && col.scent) || '#8df5dd', lineWidth: 4 * p, life: 22, glow: true });
      for (let i = 0; i < Math.round(14 * p); i++) {
        const ang = rand(-Math.PI, 0.2);
        const sp = rand(90, 380) * p;
        this._addParticle({
          type: 'circle', x: x + rand(-12, 12), y: y + rand(-12, 12),
          vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 30, grav: 650, drag: 0.975,
          life: 16 + Math.floor(Math.random() * 16), size: rand(2.6, 6.4) * p,
          color: colors[i % colors.length], alpha: 0.9
        });
      }
      for (let i = 0; i < Math.round(4 * p); i++) {
        this._spawnStars(x + rand(-24, 24), y + rand(-24, 24), 1, i % 2 ? '#fff3c4' : ((col && col.accent) || '#ffd23f'), 220);
      }
    }

    _spawnScentPuff(x, y, col, power) {
      const p = power || 1;
      const c1 = (col && (col.scent || col.gas)) || '#8df5dd';
      const c2 = (col && col.accent2) || '#ff86b7';
      const n = Math.round(7 * p);
      for (let i = 0; i < n; i++) {
        this._addParticle({
          type: 'wisp', x: x + rand(-34, 34), y: y + rand(-26, 26),
          vx: rand(-70, 70), vy: -rand(10, 75), drag: 0.975, grav: -25,
          life: 26 + Math.floor(Math.random() * 22), size: rand(22, 46) * p,
          color: i % 3 === 0 ? c2 : c1, alpha: 0.7, rot: rand(-0.3, 0.3), rotV: rand(-0.8, 0.8), seed: rand(0, 10)
        });
      }
      for (let i = 0; i < Math.round(8 * p); i++) {
        this._addParticle({
          type: 'circle', x: x + rand(-28, 28), y: y + rand(-24, 24),
          vx: rand(-80, 80), vy: -rand(20, 130), drag: 0.97,
          life: 18 + Math.floor(Math.random() * 16), size: rand(2, 4.5) * p,
          color: i % 2 ? '#e8fffa' : c1, alpha: 0.7
        });
      }
    }

    _spawnGasBurst(x, y, col, power) {
      const p = power || 1;
      const c1 = (col && (col.gas || col.scent)) || '#9ff7e6';
      const c2 = (col && col.accent2) || '#ff86b7';
      this._spawnRing(x, y, { size: 18 * p, grow: 150 * p, color: c1, lineWidth: 6 * p, life: 28, glow: true });
      this._spawnRing(x, y, { size: 8 * p, grow: 86 * p, color: '#ffffff', lineWidth: 2.5, life: 20, glow: true });
      this._spawnGlow(x, y, c1, 125 * p, 22, 0.65);
      this._spawnScentPuff(x, y, col, 0.95 * p);
      for (let i = 0; i < Math.round(16 * p); i++) {
        const ang = Math.random() * TAU;
        const sp = rand(100, 460) * p;
        this._addParticle({
          type: 'circle', x: x + rand(-14, 14), y: y + rand(-14, 14),
          vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 30, drag: 0.955, grav: 80,
          life: 18 + Math.floor(Math.random() * 18), size: rand(2.4, 6) * p,
          color: i % 4 === 0 ? c2 : (i % 2 ? '#f4fffc' : c1), alpha: 0.8
        });
      }
    }

    _toRgba(hex, alpha) {
      if (!hex) return 'rgba(255,255,255,' + alpha + ')';
      if (hex.indexOf('rgb') === 0) return hex;
      let h = String(hex).replace('#', '');
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      const n = parseInt(h, 16);
      if (isNaN(n)) return 'rgba(255,255,255,' + alpha + ')';
      return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + alpha + ')';
    }

    /* ----------------------------- RENDER ---------------------------- */

    render(ctx) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, SBKD.WIDTH, SBKD.HEIGHT);

      const shake = this.shake;
      ctx.save();
      if (shake > 0.2) {
        ctx.translate(rand(-1, 1) * shake, rand(-1, 1) * shake);
      }
      SBKD.Art.drawStage(ctx, this.animTime);
      const isUlt = this.phase === 'ult' && !!this.ult;
      if (isUlt && this.ult && this.ult.liUlt) this._drawLiUltBackdrop(ctx);
      else if (isUlt) this._drawUltBackdrop(ctx);

      // afterimages
      for (let i = 0; i < this.fighters.length; i++) {
        const f = this.fighters[i];
        for (let j = 0; j < f.trail.length; j++) {
          const tr = f.trail[j];
          SBKD.Art.drawFighter(ctx, tr, {
            ghost: true,
            alpha: 0.3 * (tr.life / tr.maxLife),
            time: this.animTime + i * 1.13,
            shadow: false,
            noSwoosh: true
          });
        }
      }

      for (let i = 0; i < this.projectiles.length; i++) {
        SBKD.Art.drawProjectile(ctx, this.projectiles[i], this.animTime);
      }

      for (let i = this.fighters.length - 1; i >= 0; i--) {
        const f = this.fighters[i];
        SBKD.Art.drawFighter(ctx, f, {
          time: this.animTime + i * 1.17,
          ultSinging: isUlt && this.ult && this.ult.attackerId === i
        });
      }

      for (let i = 0; i < this.particles.length; i++) {
        SBKD.Art.drawParticle(ctx, this.particles[i]);
      }

      if (isUlt && this.ult && this.ult.liUlt) this._drawLiUltForeground(ctx);
      else if (isUlt) this._drawUltForeground(ctx);

      // markers above the fighters
      if (!isUlt) this._drawMarkers(ctx);
      ctx.restore();

      if (this.flash > 0.004) {
        ctx.save();
        ctx.globalAlpha = Math.min(0.8, this.flash);
        ctx.fillStyle = this.flashColor;
        ctx.fillRect(0, 0, SBKD.WIDTH, SBKD.HEIGHT);
        ctx.restore();
      }

      ctx.restore();
    }

    _drawLiUltBackdrop(ctx) {
      const u = this.ult;
      if (!u) return;
      const f = this.fighters[u.attackerId];
      const fire = this._liUltMove(u.stage).ultKind === 'fire';
      const c = f.char.colors;
      const W = SBKD.WIDTH;
      const H = SBKD.HEIGHT;
      const t = this.animTime;
      ctx.save();
      ctx.fillStyle = fire ? 'rgba(38, 10, 8, 0.5)' : 'rgba(6, 18, 38, 0.52)';
      ctx.fillRect(0, 0, W, H);
      const g = ctx.createRadialGradient(f.x, f.y - 120, 20, f.x, f.y - 120, 480);
      g.addColorStop(0, fire ? 'rgba(255, 140, 60, 0.28)' : 'rgba(140, 230, 255, 0.26)');
      g.addColorStop(0.55, fire ? 'rgba(255, 90, 40, 0.11)' : 'rgba(90, 170, 255, 0.11)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      // full-screen wind / water wave ribbons
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (let s = 0; s < 6; s++) {
        ctx.strokeStyle = fire
          ? (s % 2 ? 'rgba(255, 132, 62, 0.26)' : 'rgba(255, 224, 130, 0.18)')
          : (s % 2 ? 'rgba(130, 235, 255, 0.28)' : 'rgba(170, 150, 255, 0.18)');
        ctx.lineWidth = 5 - s * 0.45;
        ctx.beginPath();
        for (let x = -20; x <= W + 20; x += 22) {
          const y = 190 + s * 62 + Math.sin(x * 0.0085 - t * 3.2 + s * 0.9) * 44 + Math.sin(x * 0.025 + t * 1.6) * 12;
          if (x === -20) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();
      ctx.restore();
    }

    _drawLiUltForeground(ctx) {
      const u = this.ult;
      if (!u) return;
      const fire = this._liUltMove(u.stage).ultKind === 'fire';
      const c = this.fighters[u.attackerId].char.colors;
      const t = this.animTime;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const label = fire ? '火 加 风' : '水 加 雷';
      ctx.font = 'italic 900 54px "Arial Black", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const pulse = 0.72 + 0.28 * Math.abs(Math.sin(t * 3.4));
      ctx.globalAlpha = 0.32 * pulse;
      ctx.lineWidth = 8;
      ctx.strokeStyle = fire ? c.fire : c.ice;
      ctx.strokeText(label, SBKD.WIDTH / 2, 116);
      ctx.fillStyle = fire ? c.fireLight : '#e8fbff';
      ctx.fillText(label, SBKD.WIDTH / 2, 116);
      ctx.restore();
    }

    _drawUltBackdrop(ctx) {
      const u = this.ult;
      if (!u) return;
      const f = this.fighters[u.attackerId];
      const c = f.char.colors;
      const W = SBKD.WIDTH;
      const H = SBKD.HEIGHT;
      ctx.save();
      ctx.fillStyle = 'rgba(8, 5, 26, 0.52)';
      ctx.fillRect(0, 0, W, H);

      const g = ctx.createRadialGradient(f.x, f.y - 115, 20, f.x, f.y - 115, 430);
      g.addColorStop(0, 'rgba(255, 237, 178, 0.25)');
      g.addColorStop(0.5, 'rgba(255, 133, 188, 0.10)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      // drifting musical staff behind the fighters
      const t = this.animTime;
      ctx.save();
      ctx.lineWidth = 2;
      for (let line = 0; line < 5; line++) {
        ctx.strokeStyle = line === 2 ? 'rgba(255, 226, 145, 0.25)' : 'rgba(141, 245, 221, 0.17)';
        ctx.beginPath();
        for (let x = -20; x <= W + 20; x += 24) {
          const y = 278 + line * 17 + Math.sin(x * 0.0105 + t * 1.1 + line * 0.55) * 22 + Math.sin(x * 0.031 - t * 0.7) * 5;
          if (x === -20) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();

      // soft colored spotlight beams from the top corners
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const beam = ctx.createLinearGradient(0, 100, 0, 600);
      beam.addColorStop(0, 'rgba(255, 130, 190, 0.10)');
      beam.addColorStop(1, 'rgba(255, 130, 190, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(f.x - 70, 100); ctx.lineTo(f.x + 80, 100); ctx.lineTo(f.x + 280, 640); ctx.lineTo(f.x - 260, 640); ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.restore();
    }

    _drawUltForeground(ctx) {
      const u = this.ult;
      if (!u) return;
      const f = this.fighters[u.attackerId];
      const c = f.char.colors;
      const t = this.animTime;
      // pulsing equalizer bars at the bottom centre
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const cx = SBKD.WIDTH / 2;
      const baseY = 672;
      for (let i = 0; i < 21; i++) {
        const wave = Math.abs(Math.sin(t * 4.5 + i * 0.62)) * 0.65 + Math.abs(Math.sin(t * 2.2 + i * 0.23)) * 0.35;
        const h = 10 + wave * 46;
        ctx.globalAlpha = 0.28 + wave * 0.3;
        ctx.fillStyle = i % 3 === 0 ? (c.aura2 || '#ff86b7') : (i % 3 === 1 ? (c.aura || '#ffd95e') : (c.scent || '#8df5dd'));
        const bx = cx - 210 + i * 20;
        ctx.fillRect(bx, baseY - h, 8, h);
      }
      ctx.restore();
    }

    _drawMarkers(ctx) {
      if (this.phase === 'matchEnd' || this.phase === 'idle') return;
      const pulse = 0.5 + 0.5 * Math.sin(this.animTime * 5);
      for (let i = 0; i < 2; i++) {
        const f = this.fighters[i];
        if (f.state === 'ko' || this.phase === 'roundEnd') continue;
        const y = f.y - 218 * f.char.scale - Math.sin(this.animTime * 4 + i) * 4;
        const color = this.mode === 'cpu' && i === 1 ? '#ff8e72' : (i === 0 ? '#ffc55c' : '#70e8ff');
        const label = this.mode === 'cpu' && i === 1 ? 'CPU' : (i === 0 ? '1P' : '2P');
        ctx.save();
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(f.x - 8, y + 9);
        ctx.lineTo(f.x + 8, y + 9);
        ctx.lineTo(f.x, y + 19);
        ctx.closePath();
        ctx.fill();
        ctx.font = '900 13px "Arial Black", "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(15,10,34,0.8)';
        ctx.strokeText(label, f.x, y - 1);
        ctx.fillStyle = color;
        ctx.fillText(label, f.x, y - 1);
        ctx.restore();
      }
    }
  }

  SBKD.Fighter = Fighter;
  SBKD.AIController = AIController;
  SBKD.Battle = Battle;
  SBKD.emptyInput = emptyInput;
})();
