"""手写补充题库（四）：高中英语语法与句型。"""
import json, os, random
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out')
rng = random.Random(20261127)
Q = []

def q(stage, subject, grade, topic, stem, correct, wrongs, expl, level='进阶'):
    opts = [correct] + list(wrongs)
    assert len(set(opts)) == 4, stem
    rng.shuffle(opts)
    Q.append({'stage': stage, 'subject': subject, 'grade': grade, 'topic': topic,
              'stem': stem, 'options': opts, 'answer': opts.index(correct),
              'explanation': expl, 'level': level, 'source': '题库扩充（人工编写）'})

items = [
    ('He ____ to school by bike every day.', 'goes', ['go', 'going', 'gone'], '一般现在时第三人称单数用 goes。', 's1'),
    ('I ____ my homework when the phone rang.', 'was doing', ['do', 'have done', 'am doing'], '过去某时正在做，用过去进行时。', 's2'),
    ('The book ____ by many students last year.', 'was read', ['read', 'reads', 'is reading'], '一般过去时的被动语态 was read。', 's2'),
    ('If it ____ tomorrow, we will stay at home.', 'rains', ['will rain', 'rained', 'is raining'], '条件状语从句主将从现。', 's1'),
    ('She asked me ____ I had finished the work.', 'whether', ['that', 'what', 'which'], '宾语从句表“是否”用 whether。', 's2'),
    ('This is the house ____ we lived in last year.', 'which', ['who', 'whom', 'whose'], '先行词是物，关系代词用 which/that。', 's1'),
    ('It is the third time that he ____ late this week.', 'has been', ['is', 'was', 'will be'], 'It is the ... time that 从句用现在完成时。', 's3'),
    ('____ hard, and you will succeed.', 'Work', ['Working', 'To work', 'Worked'], '祈使句 + and + 陈述句结构。', 's2'),
    ('He is used to ____ early in the morning.', 'getting up', ['get up', 'got up', 'gets up'], 'be used to doing 表示习惯于做某事。', 's2'),
    ('The harder you study, ____ progress you will make.', 'the more', ['more', 'the most', 'much'], 'the + 比较级, the + 比较级。', 's3'),
    ('Not until he came back ____ the truth.', 'did we know', ['we knew', 'we know', 'we did know'], 'Not until 置于句首，主句部分倒装。', 's3'),
    ('Only then ____ how much time he had wasted.', 'did he realize', ['he realized', 'he realizes', 'he did realize'], 'Only + 状语置于句首，主句倒装。', 's3'),
    ('____ from space, the earth looks blue.', 'Seen', ['Seeing', 'To see', 'See'], '主语 earth 与 see 是被动关系，用过去分词。', 's2'),
    ('I would rather you ____ tomorrow.', 'came', ['come', 'will come', 'coming'], 'would rather + 从句用虚拟语气过去式。', 's3'),
    ('The reason ____ he was late is that he missed the bus.', 'why', ['which', 'that', 'when'], '先行词 reason 表原因，用 why。', 's2'),
    ('He suggested that we ____ the meeting until next week.', 'put off', ['putting off', 'to put off', 'puts off'], 'suggest 后从句用 (should) do 虚拟语气。', 's3'),
    ('By the end of last year, he ____ in this city for ten years.', 'had lived', ['lived', 'has lived', 'lives'], '过去完成时表示过去的过去。', 's2'),
    ('There is little water in the bottle, ____?', 'is there', ['isn\'t there', 'is it', 'isn\'t it'], 'little 表否定，反义疑问用肯定形式。', 's2'),
    ('____ the bad weather, the flight was delayed.', 'Because of', ['Because', 'Although', 'So'], 'because of 后接名词短语。', 's3'),
    ('He speaks English ____ fluently as a native speaker.', 'as', ['so', 'very', 'too'], 'as ... as 表示同级比较。', 's2'),
    ('The teacher told us that light ____ faster than sound.', 'travels', ['traveled', 'will travel', 'travelling'], '客观真理用一般现在时。', 's3'),
    ('I am looking forward to ____ from you soon.', 'hearing', ['hear', 'heard', 'be heard'], 'look forward to 中 to 是介词，后接动名词。', 's1'),
    ('Hardly ____ the station when the train left.', 'had I reached', ['I had reached', 'I reached', 'did I reach'], 'Hardly ... when 句型，主句部分倒装用过去完成时。', 's3'),
    ('The more we communicate, ____ we understand each other.', 'the better', ['better', 'the best', 'well'], 'the + 比较级结构。', 's3'),
]
for stem, c, w, e, grade in items:
    q('senior', 'english', grade, 'sen-en-gram', stem, c, w, e)

if __name__ == '__main__':
    with open(os.path.join(OUT, 'facts_d.json'), 'w') as fh:
        json.dump(Q, fh, ensure_ascii=False)
    print('facts_d', len(Q))
