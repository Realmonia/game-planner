// 仅提供从赐福到物品的文字指引，核对依据见 docs/assistant.md。
type Landmark = { collectionId: string; name: string }
type Walkthrough = {
  start: Landmark
  end: Landmark
  steps: readonly { title: string; text: string }[]
}

const walkthroughs: readonly Walkthrough[] = [
  {
    start: { collectionId: 'grace-76231', name: '城寨下部' },
    end: { collectionId: '0020A760', name: '夜与火之剑' },
    steps: [
      { title: '上石桥', text: '从「城寨下部」赐福出门，走上高处的石桥。到第一个岔口左转，别直走。' },
      { title: '找屋顶', text: '到下一个平台右转，走到桥中段。往左下方看，找到紧挨着桥的方形屋顶。' },
      {
        title: '跳屋顶',
        text: '从桥左侧跳到方形屋顶，再往北落到低一层的屋顶。找有梯子的洞口，别跳到庭院里。',
      },
      { title: '开宝箱', text: '顺梯子下到房间里，打开宝箱拿夜与火之剑。拿到后可以从里面开门出去。' },
    ],
  },
  {
    start: { collectionId: 'grace-76453', name: '法洛斯要塞' },
    end: { collectionId: '2000041B', name: '拉达冈的糜烂烙印' },
    steps: [
      {
        title: '爬高塔',
        text: '从「法洛斯要塞」赐福进门，穿过有蝙蝠的大厅。走到尽头左转，爬长梯上塔。',
      },
      {
        title: '下夹层',
        text: '从塔顶右侧缺口落到屋顶。走到屋顶另一端，找伸出梯子的洞口，沿梯子下到木板夹层。',
      },
      {
        title: '跳平台',
        text: '沿木板往东北走到老鼠出没的拐角，转身朝西南看。助跑跳到对面木台，别落回大厅。',
      },
      {
        title: '取护符',
        text: '小心木台上的大老鼠。沿通道走到尽头，顺梯子回到一楼，在尸体上拾取拉达冈的糜烂烙印。',
      },
    ],
  },
  {
    start: { collectionId: 'grace-76406', name: '艾奥尼亚沼泽岸边' },
    end: { collectionId: '01FB5AD0', name: '陨石杖' },
    steps: [
      { title: '沿崖走', text: '从「艾奥尼亚沼泽岸边」赐福骑马进入沼泽，贴着左手边的崖壁往北走。' },
      {
        title: '找废墟',
        text: '到「贤者镇的废墟」后，在西南角靠近崖壁处找一间石屋。看到通往地下的楼梯就往南折返。',
      },
      { title: '过毒花', text: '认准屋里有几株喷毒小花的石屋。先避开毒雾或清掉小花，再往屋里走。' },
      { title: '取法杖', text: '走到石屋深处的窗口，靠近趴在窗台上的尸体，拾取陨石杖。' },
    ],
  },
]

export function walkthroughFor(id?: string): Walkthrough | undefined {
  return walkthroughs.find(({ end }) => end.collectionId === id)
}
